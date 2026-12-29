import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanStoreName, extractOcrFields, formatAmountEn } from './ocrFields';

test('amounts are English digits with two decimals', () => {
  assert.equal(formatAmountEn('١١٥٠٫٠٠'), '1150.00');
  assert.equal(formatAmountEn(1150), '1150.00');
  assert.equal(formatAmountEn(''), '');
});

test('OCR text extraction fills only present fields', () => {
  const f = extractOcrFields([
    'اسم المتجر: متجر التجربة',
    'رقم الفاتورة: INV-2026-1042',
    'اسم المنتج: سماعات لاسلكية',
    'ضمان سنتين',
    'الرقم الضريبي 310122393500003',
    'الإجمالي شامل الضريبة: ١١٥٠٫٠٠ ريال',
  ].join('\n'));
  assert.equal(f.store, 'متجر التجربة');
  assert.equal(f.invoice, 'INV-2026-1042');
  assert.equal(f.product, 'سماعات لاسلكية');
  assert.equal(f.months, '24');
  assert.equal(f.vatNumber, '310122393500003');
  assert.equal(f.totalAmount, '1150.00');
  assert.deepEqual(extractOcrFields('نص بلا بيانات'), {});
});

test('OCR extraction from a real test-invoice reading', () => {
  // Text as actually recognized on-device from the test invoice image.
  const f = extractOcrFields([
    'فاتورة ضريبية مبسطة للتجربة',
    'متجر التجربة للإلكترونيات',
    'الرقم الضريبي: 310122393500003',
    'التاريخ: 27-12-2026 02:13',
    'سماعات لاسلكية - ضمان سنتين',
    'السعر قبل الضريبة: 1000.00 ريال',
    'ضريبة القيمة المضافة: 150.00 ريال',
    'الإجمالي شامل الضريبة: 1150.00 ريال',
  ].join('\n'));
  assert.equal(f.store, 'متجر التجربة للإلكترونيات');
  assert.equal(f.product, 'سماعات لاسلكية');
  assert.equal(f.months, '24');
  assert.equal(f.vatNumber, '310122393500003');
  assert.equal(f.totalAmount, '1150.00');
  assert.equal(f.vatAmount, '150.00');
  assert.equal(f.date, '2026-12-27');
});

test('OCR extraction: brand and serial/IMEI only when printed', () => {
  const f = extractOcrFields([
    'العلامة التجارية: سامسونج',
    'اسم المنتج: تلفزيون 55 بوصة',
    'الرقم التسلسلي: SN-8842-XY91',
    'رقم الفاتورة: INV-991',
    'ضمان سنة',
  ].join('\n'));
  assert.equal(f.brand, 'سامسونج');
  assert.equal(f.serialNumber, 'SN-8842-XY91');
  assert.equal(f.invoice, 'INV-991');
  assert.equal(f.months, '12');

  const g = extractOcrFields('جوال HONOR Magic V5\nIMEI: 356938035643809\nضمان سنتين');
  assert.equal(g.brand, 'HONOR');
  assert.equal(g.serialNumber, '356938035643809');

  // Test invoice has no brand/invoice-number/serial printed: stays empty.
  const h = extractOcrFields('متجر التجربة للإلكترونيات\nسماعات لاسلكية - ضمان سنتين\nالرقم الضريبي: 310122393500003');
  assert.equal(h.brand, undefined);
  assert.equal(h.serialNumber, undefined);
  assert.equal(h.invoice, undefined);
  assert.equal(h.product, 'سماعات لاسلكية');
  assert.equal(h.months, '24');
});

test('OCR store name drops stray Latin noise, keeps real names', () => {
  assert.equal(cleanStoreName('متجر النور hod test للإلكترونيات'), 'متجر النور للإلكترونيات');
  assert.equal(cleanStoreName('مركز الخليج xyz لقطع غيار السيارات'), 'مركز الخليج لقطع غيار السيارات');
  assert.equal(cleanStoreName('Extra اكسترا للإلكترونيات'), 'Extra اكسترا للإلكترونيات');
  assert.equal(cleanStoreName('Jarir Bookstore'), 'Jarir Bookstore');
  const f = extractOcrFields('اسم المتجر: متجر النور hod للإلكترونيات والجوالات');
  assert.equal(f.store, 'متجر النور للإلكترونيات والجوالات');
});

test('OCR total comes from «الإجمالي شامل الضريبة», not the first amount', () => {
  const f = extractOcrFields([
    'متجر النور للإلكترونيات والجوالات',
    'جوال سامسونج 2600.00',
    'سماعة أنكر 200.00',
    'المجموع قبل الضريبة: 2800.00',
    'ضريبة القيمة المضافة: 420.00',
    'الإجمالي شامل الضريبة: 3220.00 ريال',
  ].join('\n'));
  assert.equal(f.totalAmount, '3220.00');
  assert.equal(f.vatAmount, '420.00');

  // Label and amount split across lines, generic subtotal earlier.
  const g = extractOcrFields([
    'الإجمالي قبل الضريبة 500.00',
    'ضريبة القيمة المضافة 75.00',
    'الإجمالي شامل الضريبة',
    '575.00 ريال',
  ].join('\n'));
  assert.equal(g.totalAmount, '575.00');
  assert.equal(g.vatAmount, '75.00');
});
