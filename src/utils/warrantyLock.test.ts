import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLockedEdit, isArchiveOnly, isWarrantyLocked } from './warrantyLock';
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

test('locked edit keeps core data, updates notes and audit-logs', () => {
  const out = applyLockedEdit(base, { notes: 'ملاحظة جديدة' }, '2026-12-27T00:00:00Z');
  assert.equal(out.product, 'سماعات');
  assert.equal(out.price, '1150.00');
  assert.equal(out.notes, 'ملاحظة جديدة');
  assert.equal(out.auditLog?.length, 1);
  assert.equal(out.auditLog?.[0].action, 'notes_updated');
});

test('transferred-out and merchant-issued warranties are locked', () => {
  assert.equal(isWarrantyLocked({ transferredOut: true }), true);
  assert.equal(isWarrantyLocked({ issuedByMerchant: true }), true);
  assert.equal(isArchiveOnly({ transferredOut: true }), true);
  assert.equal(isArchiveOnly({}), false);
});
