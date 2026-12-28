import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDemoMerchantState,
  DEMO_MERCHANT_NAME,
  DEMO_STORAGE_KEY,
  isDemoRecordId,
} from './demoMerchant';
import { getWarrantyStatus } from './warrantyLogic';

const now = new Date(Date.UTC(2026, 11, 28));

test('demo merchant is clearly labelled and has no real account', () => {
  const demo = createDemoMerchantState(now);
  assert.match(demo.session.merchantName ?? '', /تجريبية/);
  assert.equal(demo.session.accountId, undefined);
  assert.equal(demo.session.email, undefined);
  assert.equal(demo.settings.vatNumber, '');
  assert.ok(DEMO_STORAGE_KEY.includes('demo'));
});

test('every demo record is isolated by id prefix and demo store name', () => {
  const demo = createDemoMerchantState(now);
  for (const w of demo.warranties) {
    assert.ok(isDemoRecordId(w.id), w.id);
    assert.equal(w.store, DEMO_MERCHANT_NAME);
    assert.equal(w.verificationStatus, 'warning');
  }
  for (const c of demo.claims) {
    assert.ok(isDemoRecordId(c.id), c.id);
    assert.equal(c.store, DEMO_MERCHANT_NAME);
  }
  for (const o of demo.offers) assert.ok(isDemoRecordId(o.id), o.id);
  for (const b of demo.branches) assert.ok(isDemoRecordId(b.id), b.id);
});

test('demo sample covers dashboard, customers, claims and all statuses', () => {
  const demo = createDemoMerchantState(now);
  assert.ok(demo.warranties.length >= 8);
  assert.ok(new Set(demo.warranties.map((w) => w.consumerPhone)).size >= 5);
  assert.ok(demo.claims.some((c) => c.status === 'under_review'));
  const statuses = new Set(demo.warranties.map((w) => getWarrantyStatus(w, 30, now).key));
  assert.deepEqual([...statuses].sort(), ['active', 'expired', 'warning']);
  // English numerals only in sample numbers.
  for (const w of demo.warranties) assert.match(w.price, /^[0-9]+$/);
});
