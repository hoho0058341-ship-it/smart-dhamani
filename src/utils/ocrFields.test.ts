import assert from 'node:assert/strict';
import test from 'node:test';
import { extractOcrFields, formatAmountEn } from './ocrFields';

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

test('OCR full portrait invoice text fills every printed field', () => {
  const f = extractOcrFields([
    'شركة النور للإلكترونيات',
    'فاتورة ضريبية مبسطة',
    'INV-2026-103',
    'التاريخ 28/12/2026',
    'البيان: شاشة سامسونج 90 بوصة',
    'الرقم التسلسلي: SN90-778812',
    'ضمان سنتين من تاريخ الشراء',
    'المبلغ قبل الضريبة 14782.61',
    'قيمة الضريبة 2217.39',
    'المبلغ المستحق 17000.00 ريال',
    'الرقم الضريبي 310122393500003',
  ].join('\n'));
  assert.equal(f.store, 'شركة النور للإلكترونيات');
  assert.equal(f.invoice, 'INV-2026-103');
  assert.equal(f.product, 'شاشة سامسونج 90 بوصة');
  assert.equal(f.brand, 'Samsung');
  assert.equal(f.serialNumber, 'SN90-778812');
  assert.equal(f.months, '24');
  assert.equal(f.totalAmount, '17000.00');
  assert.equal(f.vatAmount, '2217.39');
  assert.equal(f.date, '2026-12-28');
});

test('OCR rotation scoring: upright invoice beats sideways garbage', async () => {
  const { scoreOcrReading, OCR_GOOD_SCORE } = await import('./ocrFields');
  const upright = [
    'فاتورة ضريبية مبسطة', 'متجر التجربة للإلكترونيات',
    'الرقم الضريبي: 310122393500003', 'سماعات لاسلكية - ضمان سنتين',
    'ضريبة القيمة المضافة: 150.00 ريال', 'الإجمالي شامل الضريبة: 1150.00 ريال',
  ].join('\n');
  const sideways = 'xQ 7f %% @@ 1234 zzz';
  const upScore = scoreOcrReading(upright, extractOcrFields(upright));
  const sideScore = scoreOcrReading(sideways, extractOcrFields(sideways));
  assert.ok(upScore >= OCR_GOOD_SCORE, `upright score ${upScore}`);
  assert.ok(sideScore < OCR_GOOD_SCORE, `sideways score ${sideScore}`);
  assert.ok(upScore > sideScore);
});
