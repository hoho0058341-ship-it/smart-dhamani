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
