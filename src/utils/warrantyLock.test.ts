import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLockedEdit, hideWarrantyFromConsumer, isArchiveOnly, isHiddenFromConsumer, isWarrantyLocked } from './warrantyLock';
import type { Warranty } from '../types/warranty';

const base = {
  id: 'w1', product: 'سماعات', brand: 'Sony', store: 'متجر', invoice: 'INV-1',
  purchase: '2026-12-27', months: 24, price: '1150.00', category: 'إلكترونيات',
  notes: '', verifiedStore: true, verificationStatus: 'verified', createdAt: '2026-12-27',
} as Warranty;

test('verified and transferred warranties are locked, plain ones are not', () => {
  assert.equal(isWarrantyLocked(base), true);
  assert.equal(isWarrantyLocked({ transferred: true }), true);
  assert.equal(isWarrantyLocked({ verificationStatus: 'warning' }), false);
  assert.equal(isWarrantyLocked({}), false);
});

test('locked edit keeps merchant notes/terms, writes personal note only', () => {
  const merchant = { ...base, notes: 'ملاحظة التاجر الأصلية', warrantyTerms: 'شروط التاجر' };
  const out = applyLockedEdit(merchant, { consumerNote: 'ملاحظتي الشخصية' }, '2026-12-27T00:00:00Z');
  assert.equal(out.product, 'سماعات');
  assert.equal(out.price, '1150.00');
  assert.equal(out.notes, 'ملاحظة التاجر الأصلية');
  assert.equal(out.warrantyTerms, 'شروط التاجر');
  assert.equal(out.consumerNote, 'ملاحظتي الشخصية');
  assert.equal(out.auditLog?.length, 1);
  assert.equal(out.auditLog?.[0].action, 'consumer_note_updated');
});

test('soft delete hides from consumer, keeps original record and audit', () => {
  const out = hideWarrantyFromConsumer({ ...base, issuedByMerchant: true }, '2026-12-29T00:00:00Z');
  assert.equal(isHiddenFromConsumer(out), true);
  assert.equal(out.hiddenFromConsumerAt, '2026-12-29T00:00:00Z');
  assert.equal(out.product, 'سماعات');
  assert.equal(out.auditLog?.[0].action, 'hidden_from_consumer');
});

test('transferred-out and merchant-issued warranties are locked', () => {
  assert.equal(isWarrantyLocked({ transferredOut: true }), true);
  assert.equal(isWarrantyLocked({ issuedByMerchant: true }), true);
  assert.equal(isArchiveOnly({ transferredOut: true }), true);
  assert.equal(isArchiveOnly({}), false);
});

test('zatca QR warranty is locked even when verification warned; core edit cannot tamper date/price/vat/months', () => {
  const qr = { ...base, verifiedStore: false, verificationStatus: 'warning' as const, zatcaLocked: true, purchase: '2026-11-28', price: '80.00', vatAmount: '10.44', months: 12 };
  assert.equal(isWarrantyLocked(qr), true);
  const out = applyLockedEdit(qr, { consumerNote: 'ملاحظة' });
  assert.equal(out.purchase, '2026-11-28');
  assert.equal(out.price, '80.00');
  assert.equal(out.vatAmount, '10.44');
  assert.equal(out.months, 12);
  assert.equal(out.store, qr.store);
});
