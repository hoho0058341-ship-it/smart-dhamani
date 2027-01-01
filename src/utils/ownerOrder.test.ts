import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Warranty } from '../types/warranty';
import {
  countCompletedTransfers,
  ownerBadgeText,
  ownerOrderOf,
  ownerOrdinalLabel,
  ownershipHistory,
  prospectiveOwnerOrder,
} from './ownerOrder';
import { buildAcceptedIssuedWarranty, buildTransferredWarranty } from './transferClaim';
import type { SharedTransferRecord } from './transferClaim';

function warranty(partial: Partial<Warranty>): Warranty {
  return {
    id: 'w1',
    product: 'غسالة',
    brand: 'LG',
    store: 'متجر',
    invoice: 'DHM-2027-0001',
    purchase: '2026-12-01',
    months: 24,
    price: '2000',
    category: 'أجهزة منزلية',
    notes: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    ...partial,
  } as Warranty;
}

function entry(at: string) {
  return {
    id: `tr-${at}`,
    fromOwner: 'مالك سابق',
    toOwner: 'مالك جديد',
    transferCode: 'DHM-TR-XXXX',
    transferredAt: at,
    originalInvoiceFingerprint: 'fp',
  };
}

test('no transfers: original buyer is the first owner', () => {
  assert.equal(ownerOrderOf(warranty({})), 1);
  assert.equal(ownerOrderOf(warranty({ transferHistory: [] })), 1);
  assert.equal(ownerBadgeText(1, 'ar'), 'أنت المالك الأول');
});

test('one completed transfer: second owner', () => {
  const w = warranty({ transferHistory: [entry('2026-12-10T00:00:00.000Z')] });
  assert.equal(countCompletedTransfers(w), 1);
  assert.equal(ownerOrderOf(w), 2);
  assert.equal(ownerBadgeText(2, 'ar'), 'أنت المالك الثاني');
});

test('two completed transfers: third owner', () => {
  const w = warranty({
    transferHistory: [entry('2026-12-20T00:00:00.000Z'), entry('2026-12-10T00:00:00.000Z')],
  });
  assert.equal(ownerOrderOf(w), 3);
  assert.equal(ownerBadgeText(3, 'ar'), 'أنت المالك الثالث');
});

test('entries without a completion timestamp are not counted (rejected/pending never land)', () => {
  const w = warranty({
    transferHistory: [
      entry('2026-12-10T00:00:00.000Z'),
      { ...entry(''), transferredAt: '' },
    ],
  });
  assert.equal(ownerOrderOf(w), 2);
});

test('ordinals beyond ten fall back to رقم N', () => {
  assert.equal(ownerOrdinalLabel(10), 'العاشر');
  assert.equal(ownerOrdinalLabel(11), 'رقم 11');
  assert.equal(ownerBadgeText(12, 'ar'), 'أنت المالك رقم 12');
});

test('prospective order for an incoming peer transfer is snapshot order + 1', () => {
  const snapshot = warranty({ transferHistory: [entry('2026-12-10T00:00:00.000Z')] });
  assert.equal(prospectiveOwnerOrder(snapshot), 3);
  assert.equal(prospectiveOwnerOrder(warranty({})), 2);
});

test('ownership history is chronological with resulting orders and no identities', () => {
  const w = warranty({
    transferHistory: [entry('2026-12-20T00:00:00.000Z'), entry('2026-12-10T00:00:00.000Z')],
  });
  const h = ownershipHistory(w);
  assert.deepEqual(
    h.map((x) => x.resultingOrder),
    [2, 3]
  );
  assert.equal(h[0].transferredAt, '2026-12-10T00:00:00.000Z');
  assert.deepEqual(Object.keys(h[0]).sort(), ['resultingOrder', 'transferredAt']);
});

function record(snapshot: Warranty, issued: boolean): SharedTransferRecord {
  return {
    code: 'DHM-TR-TEST1234',
    warrantyId: snapshot.id,
    warrantySnapshot: snapshot,
    fromOwner: issued ? 'متجر' : 'حسن',
    originalInvoiceFingerprint: 'fp',
    createdAt: '2026-12-15T00:00:00.000Z',
    expiresAt: '2027-01-10T00:00:00.000Z',
    claimed: false,
  } as SharedTransferRecord;
}

test('peer transfer acceptance adds exactly one order and carries the product image', () => {
  const snapshot = warranty({ productImageId: 'washing-machine', productImageUrl: 'https://x/y.jpg' });
  const copy = buildTransferredWarranty(record(snapshot, false), 'المشتري', '2026-12-16T00:00:00.000Z', 'w2', '');
  assert.equal(ownerOrderOf(copy), 2);
  assert.equal(copy.productImageId, 'washing-machine');
  assert.equal(copy.productImageUrl, 'https://x/y.jpg');
});

test('merchant-issued acceptance: the receiving customer stays the first owner, image carried', () => {
  const snapshot = warranty({
    issuedByMerchant: true,
    productImageId: 'refrigerator',
    productImageUrl: 'https://x/fridge.jpg',
  });
  const copy = buildAcceptedIssuedWarranty(record(snapshot, true), '0500000000', '2026-12-16T00:00:00.000Z', 'w3');
  assert.equal(ownerOrderOf(copy), 1);
  assert.equal(copy.productImageId, 'refrigerator');
  assert.equal(copy.productImageUrl, 'https://x/fridge.jpg');
});
