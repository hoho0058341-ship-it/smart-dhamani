import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MerchantOffer } from '../types/warranty';
import {
  buildSharedOfferDoc,
  isOfferVisibleTo,
  mergeOffers,
  offerInboxPhone,
} from './offers';

const base: MerchantOffer = {
  id: 'offer-1',
  merchantName: 'متجر التجربة',
  merchantCR: '1010',
  title: 'خصم 35%',
  description: 'خصم حصري',
  offerType: 'discount',
  discountValue: '35%',
  promoCode: 'DHM-ABCD',
  targetAudience: 'all',
  category: 'إلكترونيات',
  validUntil: '2027-01-28',
  status: 'active',
  createdAt: '2026-12-29',
};

test('shared doc carries merchant uid and no phone for all-customers offers', () => {
  const doc = buildSharedOfferDoc(base, 'uid-merchant');
  assert.equal(doc.merchantUid, 'uid-merchant');
  assert.equal('targetPhone' in doc, false);
  assert.equal(offerInboxPhone(base), '');
});

test('targeted offer routes to the normalized customer inbox', () => {
  const targeted = { ...base, targetAudience: 'specific_phone' as const, targetPhone: '0544455862' };
  assert.equal(offerInboxPhone(targeted), '+966544455862');
  const doc = buildSharedOfferDoc(targeted, 'uid-merchant');
  assert.equal(doc.targetPhoneNormalized, '+966544455862');
});

test('visibility: everyone sees all-audience, only the target sees targeted', () => {
  assert.equal(isOfferVisibleTo(base, '0500000000', '2026-12-29'), true);
  const targeted = { ...base, targetAudience: 'specific_phone' as const, targetPhone: '0544455862' };
  assert.equal(isOfferVisibleTo(targeted, '+966544455862', '2026-12-29'), true);
  assert.equal(isOfferVisibleTo(targeted, '0501111111', '2026-12-29'), false);
  assert.equal(isOfferVisibleTo({ ...base, status: 'paused' }, undefined, '2026-12-29'), false);
  assert.equal(isOfferVisibleTo(base, undefined, '2027-02-01'), false);
});

test('merge: cloud copy wins, local-only kept, newest first', () => {
  const older = { ...base, id: 'offer-0', createdAt: '2026-12-28' };
  const pausedCloud = { ...base, status: 'paused' as const };
  const merged = mergeOffers([base, older], [pausedCloud]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'offer-1');
  assert.equal(merged[0].status, 'paused');
});

import {
  buildOfferRedemptionDoc,
  buildOfferRedemptionPayload,
  checkOfferRedemption,
  offerRedemptionDocId,
  parseOfferRedemptionPayload,
} from './offers';

test('redemption QR payload round-trips offer, consumer, coupon, timestamp', () => {
  const raw = buildOfferRedemptionPayload(base, 'consumer-1', 1767000000000);
  assert.ok(raw.startsWith('DHM-OFFER:'));
  const parsed = parseOfferRedemptionPayload(raw);
  assert.deepEqual(parsed, {
    offerId: 'offer-1',
    consumerId: 'consumer-1',
    couponCode: 'DHM-ABCD',
    timestamp: 1767000000000,
  });
  assert.equal(parseOfferRedemptionPayload('DHM-USER:xyz'), null);
  assert.equal(parseOfferRedemptionPayload('DHM-OFFER:not-json'), null);
  assert.equal(parseOfferRedemptionPayload('DHM-OFFER:{"offerId":"x"}'), null);
});

test('redemption doc id is deterministic per offer and customer', () => {
  assert.equal(offerRedemptionDocId('offer-1', 'consumer-1'), 'offer-1__consumer-1');
  const doc = buildOfferRedemptionDoc(
    { ...base, merchantUid: 'uid-merchant' },
    { offerId: 'offer-1', consumerId: 'consumer-1', couponCode: 'DHM-ABCD', timestamp: 1 },
    '2026-12-29T07:30:00.000Z'
  );
  assert.equal(doc.id, 'offer-1__consumer-1');
  assert.equal(doc.merchantUid, 'uid-merchant');
  assert.equal(doc.discountValue, '35%');
});

test('merchant verification: own active offer passes, others refused', () => {
  const mine = { ...base, merchantUid: 'uid-merchant' };
  const payload = {
    offerId: 'offer-1',
    consumerId: 'consumer-1',
    couponCode: 'DHM-ABCD',
    timestamp: 1,
  };
  assert.deepEqual(checkOfferRedemption(mine, payload, 'uid-merchant', false, '2026-12-29'), { ok: true });
  // Another store's offer.
  assert.deepEqual(checkOfferRedemption(mine, payload, 'uid-other', false, '2026-12-29'), { ok: false, reason: 'not-mine' });
  // Already redeemed by this customer.
  assert.deepEqual(checkOfferRedemption(mine, payload, 'uid-merchant', true, '2026-12-29'), { ok: false, reason: 'expired-or-used' });
  // Expired and paused.
  assert.deepEqual(checkOfferRedemption(mine, payload, 'uid-merchant', false, '2027-02-01'), { ok: false, reason: 'expired-or-used' });
  assert.deepEqual(checkOfferRedemption({ ...mine, status: 'paused' }, payload, 'uid-merchant', false, '2026-12-29'), { ok: false, reason: 'expired-or-used' });
  // Coupon mismatch.
  assert.deepEqual(checkOfferRedemption(mine, { ...payload, couponCode: 'DHM-XXXX' }, 'uid-merchant', false, '2026-12-29'), { ok: false, reason: 'coupon-mismatch' });
});

test('shared doc carries expiry epoch for rules-side redemption checks', () => {
  const doc = buildSharedOfferDoc(base, 'uid-merchant');
  assert.equal(doc.validUntilMs, Date.parse('2027-01-28T23:59:59+03:00'));
  assert.equal('redemptionCount' in doc, false);
});
