import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyOptionalDefaults,
  detectStoreSector,
  isSameInvoiceDuplicate,
  quickChipsFor,
} from './quickChips';

test('sector detection from QR store name', () => {
  assert.equal(detectStoreSector('الريان لقطع غيار السيارات'), 'auto');
  assert.equal(detectStoreSector('ورشة الخليج لصيانة السيارات'), 'auto');
  assert.equal(detectStoreSector('مكتبة جرير'), 'electronics');
  assert.equal(detectStoreSector('اكسترا للإلكترونيات'), 'electronics');
  assert.equal(detectStoreSector('متجر النور'), 'general');
  assert.equal(detectStoreSector(''), 'general');
  assert.equal(detectStoreSector(undefined), 'general');
});

test('chips follow the sector for product and brand', () => {
  assert.ok(quickChipsFor('قطع غيار النور', 'product').includes('فحمات أمامية'));
  assert.ok(quickChipsFor('قطع غيار النور', 'brand').includes('تويوتا (Toyota)'));
  assert.ok(quickChipsFor('جرير', 'product').includes('مكيف سبليت'));
  assert.ok(quickChipsFor('جرير', 'brand').includes('سامسونج (Samsung)'));
  assert.deepEqual(quickChipsFor('متجر عام', 'product'), [
    'جهاز كهربائي',
    'قطعة غيار',
    'جوال / إكسسوار',
  ]);
  assert.deepEqual(quickChipsFor('متجر عام', 'brand'), ['أصلي / وكالة']);
});

test('empty optional fields get organized defaults, never block', () => {
  const { fields, usedDefault } = applyOptionalDefaults({
    product: '',
    brand: '  ',
    invoice: '',
    serialNumber: '',
    partNumber: '',
    storePhone: '',
  });
  assert.equal(fields.product, 'منتج من فاتورة QR');
  assert.equal(fields.brand, 'غير محدد');
  assert.equal(fields.invoice, 'غير محدد');
  assert.equal(fields.serialNumber, '');
  assert.equal(usedDefault, true);
});

test('filled fields are untouched and not marked as defaults', () => {
  const { fields, usedDefault } = applyOptionalDefaults({
    product: 'جوال',
    brand: 'آبل (Apple)',
    invoice: 'INV-1',
  });
  assert.equal(fields.product, 'جوال');
  assert.equal(usedDefault, false);
});

test('multi-product same invoice: different serial/product is not a duplicate', () => {
  const first = { product: 'جوال', serialNumber: 'IMEI-111' };
  assert.equal(isSameInvoiceDuplicate(first, { product: 'جوال', serialNumber: 'IMEI-222' }), false);
  assert.equal(isSameInvoiceDuplicate(first, { product: 'سماعة', serialNumber: '' }), false);
  assert.equal(isSameInvoiceDuplicate(first, { product: 'جوال', serialNumber: 'IMEI-111' }), true);
  assert.equal(
    isSameInvoiceDuplicate({ product: 'جوال' }, { product: 'جوال' }),
    true
  );
});
