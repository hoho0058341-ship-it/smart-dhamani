import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanRecordForCloud } from './cloudRecord';

test('known string fields holding numbers are coerced, not refused', () => {
  const out = cleanRecordForCloud({
    id: 'w1',
    invoice: 12345,
    storePhone: 966500000000,
    vatAmount: 150,
    product: 'تلفزيون',
  });
  assert.equal(out.invoice, '12345');
  assert.equal(out.storePhone, '966500000000');
  assert.equal(out.vatAmount, '150');
  assert.equal(out.product, 'تلفزيون');
});

test('boolean and date fields are coerced to rule types', () => {
  const out = cleanRecordForCloud({
    verifiedStore: 'true',
    transferred: 0,
    purchase: Date.UTC(2026, 11, 27),
    invoiceTime: '2026-12-27T02:13:00',
  });
  assert.equal(out.verifiedStore, true);
  assert.equal(out.transferred, false);
  assert.match(String(out.purchase), /^2026-12-27T/);
  assert.equal(out.invoiceTime, '2026-12-27T02:13:00');
});

test('objects in string fields and nested undefined are dropped', () => {
  const out = cleanRecordForCloud({
    store: { name: 'x' },
    auditLog: [{ id: 'a1', action: 'note', details: undefined }],
    receiptMeta: { name: 'inv.png', sizeBytes: 10, extra: null },
  });
  assert.equal('store' in out, false);
  assert.deepEqual(out.auditLog, [{ id: 'a1', action: 'note' }]);
  assert.deepEqual(out.receiptMeta, { name: 'inv.png', sizeBytes: 10 });
});

test('claim enums outside the rules are dropped only for claims', () => {
  const claim = cleanRecordForCloud({ type: 'other', status: 'pending' }, 'claims');
  assert.equal('type' in claim, false);
  assert.equal('status' in claim, false);
  const transfer = cleanRecordForCloud({ status: 'pending' }, 'transfers');
  assert.equal(transfer.status, 'pending');
});

test('over-long strings are truncated to rule caps', () => {
  const out = cleanRecordForCloud({ notes: 'x'.repeat(6000), product: 'y'.repeat(400) });
  assert.equal(String(out.notes).length, 5000);
  assert.equal(String(out.product).length, 300);
});
