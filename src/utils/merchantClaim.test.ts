import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMerchantClaimDoc,
  normalizeMerchantClaimStatus,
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
  assert.ok(Object.keys(doc).every((k) => (MERCHANT_CLAIM_CREATE_KEYS as readonly string[]).includes(k)));
  assert.equal(doc.id, 'c-1');
  assert.equal(doc.consumerUid, 'uid-consumer');
  assert.equal(doc.merchantId, 'uid-merchant');
  // Merchant-side progress always starts fresh, local status/reply stay local.
  assert.equal(doc.status, 'new');
  // Legacy start for the previously published rules.
  assert.equal(buildMerchantClaimDoc(claim, 'uid-consumer', 'under_review').status, 'under_review');
  assert.equal(doc.merchantReply, undefined);
  assert.equal(doc.merchantStatus, undefined);
});

test('preview fields ride along when present', () => {
  const doc = buildMerchantClaimDoc({ ...claim, vatNumber: '300123456700003', invoiceNumber: 'INV-9', productName: 'مكيف', purchaseDate: '2026-01-01', expiryDate: '2028-01-01', transferId: 'DHM-TR-1', attachmentName: 'fault.jpg' }, 'uid-consumer');
  assert.equal(doc.vatNumber, '300123456700003');
  assert.equal(doc.invoiceNumber, 'INV-9');
  assert.equal(doc.productName, 'مكيف');
  assert.equal(doc.purchaseDate, '2026-01-01');
  assert.equal(doc.expiryDate, '2028-01-01');
  assert.equal(doc.transferId, 'DHM-TR-1');
  assert.equal(doc.attachmentName, 'fault.jpg');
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
      warrantyId: undefined,
      merchantStatus: 'repairing',
      merchantReply: 'جارٍ الإصلاح',
      technicalReply: undefined,
      updatedAt: '2026-12-30',
      maintenanceRecords: undefined,
    }
  );
  assert.equal(
    toMerchantClaimUpdate('c-1', { status: 'bogus' }).merchantStatus,
    undefined
  );
});

test('phase-3 statuses and technical reply mirror live, legacy kept', () => {
  for (const [raw, want] of [
    ['new', 'new'], ['inspecting', 'inspecting'],
    ['fixed_or_replaced', 'fixed_or_replaced'], ['closed', 'closed'],
    ['under_review', 'under_review'], ['repairing', 'repairing'],
    ['قيد الفحص', 'inspecting'], ['تم الإصلاح أو الاستبدال', 'fixed_or_replaced'],
  ] as const) {
    assert.equal(normalizeMerchantClaimStatus(raw), want);
  }
  const update = toMerchantClaimUpdate('c-1', {
    status: 'inspecting',
    technicalReply: 'جارٍ فحص الضاغط',
    merchantReply: 'استلمنا الجهاز',
    updatedAt: '2026-12-30T10:00:00.000Z',
  });
  assert.equal(update.merchantStatus, 'inspecting');
  assert.equal(update.technicalReply, 'جارٍ فحص الضاغط');
  assert.equal(update.merchantReply, 'استلمنا الجهاز');
  // Cleared technical reply propagates; alias field is accepted.
  assert.equal(toMerchantClaimUpdate('c-1', { technicalReply: '' }).technicalReply, '');
  assert.equal(toMerchantClaimUpdate('c-1', { techReply: 'رد' }).technicalReply, 'رد');
});

test('embedded maintenance entries are sanitised as merchant records', () => {
  const update = toMerchantClaimUpdate('c-1', {
    status: 'fixed_or_replaced',
    maintenanceRecords: [
      { id: 'm-1', date: '2026-12-30', faultDescription: 'تبديل الضاغط', status: 'replaced', notes: 'تم' },
      { faultDescription: '   ' },
      'junk',
    ],
  });
  assert.equal(update.maintenanceRecords?.length, 1);
  assert.equal(update.maintenanceRecords?.[0].source, 'merchant');
  assert.equal(update.maintenanceRecords?.[0].claimId, 'c-1');
  assert.equal(update.maintenanceRecords?.[0].status, 'replaced');
});
