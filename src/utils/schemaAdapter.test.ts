import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptClaim, adaptWarranty, toCloudRecord } from './schemaAdapter';

test('legacy warranty gets every core field with safe defaults', () => {
  const w = adaptWarranty({ product: 'جوال', invoice: 'INV-1', purchase: '2026-01-15', months: 12 }, 'w1');
  assert.equal(w.id, 'w1');
  assert.equal(w.productName, 'جوال');
  assert.equal(w.invoiceNumber, 'INV-1');
  assert.equal(w.purchaseDate, '2026-01-15');
  assert.equal(w.expiryDate, '2027-01-15');
  assert.equal(w.vatNumber, '');
  assert.equal(w.serialNumber, '');
  assert.equal(w.status, '');
  assert.equal(w.transferId, '');
  assert.equal(w.schemaVersion, 1);
});

test('new-shape warranty and future fields survive untouched', () => {
  const w = adaptWarranty({
    id: 'w2', productName: 'شاشة', invoiceNumber: 'INV-2', vatNumber: '300123456700003',
    serialNumber: 'SN1', purchaseDate: '2026-06-01', expiryDate: '2028-06-01',
    status: 'accepted', transferId: 'DHM-TR-1', futureField: { x: 1 },
  }) as unknown as Record<string, unknown>;
  assert.equal(w.product, 'شاشة');
  assert.equal(w.invoice, 'INV-2');
  assert.deepEqual(w.futureField, { x: 1 });
});

test('claim adapter normalises status and keeps claimMediaUrl', () => {
  const c = adaptClaim({ id: 'c1', status: 'weird', claimMediaUrl: 'https://x/y.jpg' });
  assert.equal(c.status, 'under_review');
  assert.equal(c.claimMediaUrl, 'https://x/y.jpg');
  assert.equal(c.vatNumber, '');
});

test('write path stamps schemaVersion and core fields, omits blanks', () => {
  const out = toCloudRecord({ id: 'w3', product: 'سماعة', invoice: 'INV-3', purchase: '2026-01-01', months: 6 }, 'warranties');
  assert.equal(out.schemaVersion, 1);
  assert.equal(out.productName, 'سماعة');
  assert.equal(out.invoiceNumber, 'INV-3');
  assert.equal(out.expiryDate, '2026-07-01');
  assert.equal('vatNumber' in out, false);
});
