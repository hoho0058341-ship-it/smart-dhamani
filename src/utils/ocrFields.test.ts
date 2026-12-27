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
