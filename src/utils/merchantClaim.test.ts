import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMerchantClaimDoc,
  toMerchantClaimUpdate,
  MERCHANT_CLAIM_CREATE_KEYS,
} from './merchantClaim';
import type { Claim } from '../types/warranty';

const claim: Claim = {
  id: 'c-1',
  refNumber: 'CLM-2026-0001',
  warrantyId: 'w-1',
  warrantyProduct: 'مكيف',
  warrantyBrand: 'Gree',
  store: 'متجر النور',
  invoice: 'INV-9',
  serialNumber: 'SN-123',
  type: 'repair',
  status: 'approved',
  issueDescription: 'لا يبرد',
  contactPhone: '0501234567',
  merchantId: 'uid-merchant',
  merchantReply: 'رد قديم لا يجب أن يُنشر من المستهلك',
  merchantStatus: 'repairing',
  createdAt: '2026-12-29',
  updatedAt: '2026-12-29',
};

test('shared merchant claim doc matches firestore.rules create keys exactly', () => {
  const doc = buildMerchantClaimDoc(claim, 'uid-consumer');
  assert.deepEqual(Object.keys(doc).sort(), [...MERCHANT_CLAIM_CREATE_KEYS].sort());
  assert.equal(doc.id, 'c-1');
  assert.equal(doc.consumerUid, 'uid-consumer');
  assert.equal(doc.merchantId, 'uid-merchant');
  // Merchant-side progress always starts fresh, local status/reply stay local.
  assert.equal(doc.status, 'under_review');
  assert.equal(doc.merchantReply, undefined);
  assert.equal(doc.merchantStatus, undefined);
});

test('serial number is omitted when absent and long fields are capped', () => {
  const doc = buildMerchantClaimDoc(
    { ...claim, serialNumber: undefined, issueDescription: 'ع'.repeat(6000) },
    'uid-consumer'
  );
  assert.equal('serialNumber' in doc, false);
  assert.equal(String(doc.issueDescription).length, 5000);
});

test('merchant update keeps only a valid status and a bounded reply', () => {
  assert.deepEqual(
    toMerchantClaimUpdate('c-1', {
      merchantId: 'uid-merchant',
      status: 'repairing',
      merchantReply: 'جارٍ الإصلاح',
      updatedAt: '2026-12-30',
      consumerUid: 'uid-consumer',
    }),
    {
      id: 'c-1',
      merchantId: 'uid-merchant',
      merchantStatus: 'repairing',
      merchantReply: 'جارٍ الإصلاح',
      updatedAt: '2026-12-30',
    }
  );
  assert.equal(
    toMerchantClaimUpdate('c-1', { status: 'completed' }).merchantStatus,
    undefined
  );
});
