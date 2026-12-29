import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicVerificationDoc, toPublicVerification } from './publicVerification';

test('public doc carries only establishment/product/status/expiry', () => {
  const doc = buildPublicVerificationDoc('uid-1', {
    store: 'متجر النور', product: 'مكيف', status: 'ساري', expiryDate: '2028-01-01',
  });
  assert.deepEqual(Object.keys(doc).sort(), ['expiryDate', 'ownerUid', 'product', 'status', 'store']);
});

test('legacy productType docs still read as product, extras ignored', () => {
  assert.deepEqual(
    toPublicVerification({ productType: 'مكيف', status: 'ساري', expiryDate: '2028-01-01', brand: 'Gree', invoice: 'INV-9' }),
    { store: '', product: 'مكيف', status: 'ساري', expiryDate: '2028-01-01' }
  );
});
