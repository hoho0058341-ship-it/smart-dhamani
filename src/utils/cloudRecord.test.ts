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
  assert.equal('receiptMeta' in out, false); // local-only photo metadata, never sent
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

import { diagnoseCloudRefusal } from './cloudRecord';

test('every rule limit is shaped: unknown data-url/huge fields, receiptMeta, field count', () => {
  const rec: Record<string, unknown> = {
    id: 'w1', product: 'x'.repeat(400), notes: 'y'.repeat(9000),
    imageUrl: 'data:image/png;base64,' + 'a'.repeat(5000),
    receiptUrl: 'data:application/pdf;base64,' + 'b'.repeat(5000),
    unknownHuge: 'z'.repeat(9000), unknownData: 'data:text/plain;base64,AAAA',
    receiptMeta: { name: 'n'.repeat(300), mimeType: 'image/png', sizeBytes: 12.7, dataUrl: 'data:x' },
    auditLog: Array.from({ length: 300 }, (_, i) => ({ id: String(i) })),
    months: 99999, price: 'p'.repeat(100), verifiedStore: 'yes',
  };
  for (let i = 0; i < 90; i++) rec['extra' + i] = i;
  const out = cleanRecordForCloud(rec);
  assert.deepEqual(diagnoseCloudRefusal(out, 'warranties', null), []);
  assert.equal('unknownData' in out, false);
  assert.equal('receiptMeta' in out, false);
});

test('diagnosis names legacy cloud fields and locked core diffs, values never shown', () => {
  const cloud = { verifiedStore: true, product: 'تلفزيون', imageUrl: 'data:image/png;base64,' + 'a'.repeat(3000), notes: 'x'.repeat(6000) };
  const shaped = cleanRecordForCloud({ product: 'سماعات', notes: 'ok' });
  const bad = diagnoseCloudRefusal(shaped, 'warranties', cloud);
  assert.ok(bad.includes('imageUrl'));
  assert.ok(bad.includes('product'));
  assert.ok(!bad.includes('notes')); // shaped notes replace cloud notes in merge
  const cloudBad = diagnoseCloudRefusal({}, 'warranties', cloud);
  assert.ok(cloudBad.includes('imageUrl') && cloudBad.includes('notes'));
});

test('receiptMeta never refuses a locked warranty sync (2026-12-28 regression)', () => {
  const cloud = { verifiedStore: true, product: 'تلفزيون', receiptMeta: { name: 'old.png', mimeType: 'image/png', sizeBytes: 999 } };
  const shaped = cleanRecordForCloud({ product: 'تلفزيون', notes: 'ok', receiptMeta: { name: 'new.jpg', mimeType: 'image/jpeg', sizeBytes: 123 } });
  assert.equal('receiptMeta' in shaped, false);
  assert.deepEqual(diagnoseCloudRefusal(shaped, 'warranties', cloud), []);
});

test('declaration contract fields survive cloud shaping untruncated', () => {
  const text = 'إقرار '.repeat(150);
  const out = cleanRecordForCloud({
    id: 'w1',
    productCondition: 'used_under_warranty',
    conditionNotes: 'خدش بسيط',
    merchantDeclarationAccepted: true,
    merchantDeclarationText: text,
    merchantAcceptedAt: '2026-12-31T01:00:00.000Z',
    declarationAccepted: true,
    declarationType: 'merchant_to_customer',
    hasSerialNumber: false,
    declarationText: text,
    acceptedByUid: 'uid-1',
    senderDeclarationAccepted: true,
    senderDeclarationText: text,
    senderAcceptedAt: '2026-12-31T02:00:00.000Z',
    platformDisclaimerAccepted: true,
  }, 'warranties');
  assert.equal(out.productCondition, 'used_under_warranty');
  assert.equal(out.merchantDeclarationText, text);
  assert.equal(out.declarationText, text);
  assert.equal(out.senderDeclarationText, text);
  assert.equal(out.declarationAccepted, true);
  assert.equal(out.hasSerialNumber, false);
  assert.equal(out.platformDisclaimerAccepted, true);
});
