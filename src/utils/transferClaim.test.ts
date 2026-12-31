import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTransferredWarranty, transferClaimStatus } from './transferClaim';
import type { SharedTransferRecord } from './transferClaim';
import type { Warranty } from '../types/warranty';

const snapshot = {
  id: 'w-friend', product: 'جوال هونر', brand: 'Honor', store: 'متجر',
  invoice: 'INV-9', purchase: '2026-12-20', months: 24, price: '3900',
  category: 'إلكترونيات', notes: '', verifiedStore: true,
  verificationStatus: 'verified', createdAt: '2026-12-20',
  receipt: { name: 'r.jpg', mimeType: 'image/jpeg', sizeBytes: 10, dataUrl: 'data:x' },
} as unknown as Warranty;

const record: SharedTransferRecord = {
  code: 'DHM-TR-2026-ABCD1234',
  warrantyId: 'w-friend',
  warrantySnapshot: snapshot,
  fromOwner: 'صديق حسن',
  fromUid: 'uid-sender',
  originalInvoiceFingerprint: 'fp-1',
  createdAt: '2026-12-27T00:00:00Z',
  expiresAt: '2026-12-28T00:00:00Z',
  claimed: false,
};
const now = new Date('2026-12-27T12:00:00Z').getTime();

test('another signed-in user may claim an unexpired unclaimed code', () => {
  assert.equal(transferClaimStatus(record, 'uid-hassan', now), 'ok');
});

test('missing, claimed, expired and own codes are distinguished', () => {
  assert.equal(transferClaimStatus(null, 'uid-hassan', now), 'not-found');
  assert.equal(transferClaimStatus({ ...record, claimed: true }, 'uid-hassan', now), 'claimed');
  assert.equal(
    transferClaimStatus(record, 'uid-hassan', new Date('2026-12-29T00:00:00Z').getTime()),
    'expired'
  );
  assert.equal(transferClaimStatus(record, 'uid-sender', now), 'own-code');
});

test('recipient copy is locked as transferred with history, without receipt photo', () => {
  const copy = buildTransferredWarranty(record, 'حسن الحربي', '2026-12-27', 'w-new', 'نُقلت الملكية');
  assert.equal(copy.id, 'w-new');
  assert.equal(copy.transferred, true);
  assert.equal(copy.product, 'جوال هونر');
  assert.equal((copy as { transferCode?: string }).transferCode, record.code);
  assert.equal(copy.transferHistory?.[0].fromOwner, 'صديق حسن');
  assert.equal(copy.transferHistory?.[0].toOwner, 'حسن الحربي');
  assert.equal((copy as { receipt?: unknown }).receipt, undefined);
});

test('shared doc matches firestore.rules key list exactly', async () => {
  const { buildSharedTransferDoc } = await import('./transferClaim');
  const doc = buildSharedTransferDoc(
    { ...record, claimedBy: 'x', claimedAt: '2026-12-27T01:00:00Z' },
    'uid-sender'
  );
  assert.deepEqual(Object.keys(doc).sort(), [
    'claimed', 'code', 'createdAt', 'docHash', 'expiresAt', 'fromOwner',
    'fromUid', 'id', 'originalInvoiceFingerprint', 'status', 'warrantyId',
    'warrantySnapshot',
  ]);
  assert.equal(doc.claimed, false);
  assert.equal(doc.status, 'pending');
  assert.equal(doc.docHash, 'fp-1');
  assert.equal(doc.fromUid, 'uid-sender');
  assert.equal(doc.code, record.code);
  const snap = doc.warrantySnapshot as Record<string, unknown>;
  assert.equal(snap.receipt, undefined);
  assert.equal(snap.product, 'جوال هونر');
});

test('accepted store link copy is locked merchant warranty', async () => {
  const { buildAcceptedIssuedWarranty, isIssuedSnapshot } = await import('./transferClaim');
  const issued = {
    ...record,
    code: 'DHM-ISS-2026-ABCD2345',
    warrantySnapshot: {
      ...record.warrantySnapshot,
      store: 'متجر النور',
      issuedByMerchant: true,
      consumerAcceptanceStatus: 'pending_acceptance' as const,
    },
  };
  assert.equal(isIssuedSnapshot(issued.warrantySnapshot), true);
  assert.equal(isIssuedSnapshot(record.warrantySnapshot), false);
  const copy = buildAcceptedIssuedWarranty(issued, '0501234567', '2026-12-28T06:00:00.000Z', 'w-iss-1');
  assert.equal(copy.issuedByMerchant, true);
  assert.equal(copy.verifiedStore, true);
  assert.equal(copy.consumerAcceptanceStatus, 'accepted');
  assert.equal(copy.consumerPhone, '0501234567');
  assert.equal(copy.claimCode, 'DHM-ISS-2026-ABCD2345');
});

test('transferred copy keeps original purchase/duration: 6 months used, 18 left', async () => {
  const old = { ...snapshot, purchase: '2026-06-29', months: 24 } as unknown as Warranty;
  const copy = buildTransferredWarranty(
    { ...record, warrantySnapshot: old }, 'مشتري جديد', '2026-12-29T00:00:00Z', 'w-buyer', ''
  );
  assert.equal(copy.purchase, '2026-06-29');
  assert.equal(copy.months, 24);
  const { getWarrantyStatus, getWarrantyUsage, formatWarrantyUsage } = await import('./warrantyLogic');
  const ref = new Date(Date.UTC(2026, 11, 29));
  const st = getWarrantyStatus(copy, 30, ref);
  assert.equal(st.endDateIso, '2028-06-29');
  const usage = getWarrantyUsage(copy, 'ar', ref);
  assert.equal(usage.usedLabel, '6 أشهر');
  assert.equal(usage.remainingLabel, 'سنة ونصف');
  assert.match(formatWarrantyUsage(copy, 'ar', ref), /المتبقي: سنة ونصف/);
});

test('expired warranty stays expired after transfer, never renewed', async () => {
  const old = { ...snapshot, purchase: '2023-01-01', months: 24 } as unknown as Warranty;
  const copy = buildTransferredWarranty(
    { ...record, warrantySnapshot: old }, 'مشتري جديد', '2026-12-29T00:00:00Z', 'w-buyer2', ''
  );
  const { getWarrantyStatus, getWarrantyUsage } = await import('./warrantyLogic');
  const ref = new Date(Date.UTC(2026, 11, 29));
  assert.equal(getWarrantyStatus(copy, 30, ref).key, 'expired');
  assert.equal(getWarrantyUsage(copy, 'ar', ref).expired, true);
  assert.match(getWarrantyUsage(copy, 'ar', ref).remainingLabel, /منتهي/);
});

test('manual short code DHM-XXXX and full codes normalize, junk rejected', async () => {
  const { normalizeManualClaimCode } = await import('./transferClaim');
  assert.equal(normalizeManualClaimCode(' dhm-a7k2 '), 'DHM-A7K2');
  assert.equal(normalizeManualClaimCode('dhm-iss-2026-abcd2345'), 'DHM-ISS-2026-ABCD2345');
  assert.equal(normalizeManualClaimCode('DHM-TR-2026-ABCD1234'), 'DHM-TR-2026-ABCD1234');
  assert.equal(normalizeManualClaimCode('hello'), null);
  assert.equal(normalizeManualClaimCode('DHM-'), null);
});

test('burned token (tokenUsed) can never be claimed again on any channel', () => {
  assert.equal(transferClaimStatus({ ...record, tokenUsed: true }, 'uid-hassan', now), 'claimed');
});

test('accepted issued copy carries issuer identity and burned token', async () => {
  const { buildAcceptedIssuedWarranty } = await import('./transferClaim');
  const issued = {
    ...record,
    code: 'DHM-ISS-2026-ABCD2345',
    warrantySnapshot: {
      ...record.warrantySnapshot,
      issuedByMerchant: true,
      issuedByName: 'سارة الكاشير',
      issuedByStaffId: 'EMP-7',
      issuedByRole: 'كاشير',
      consumerAcceptanceStatus: 'pending_acceptance' as const,
    },
  };
  const copy = buildAcceptedIssuedWarranty(issued, '0501234567', '2026-12-29T06:00:00.000Z', 'w-iss-2', 'manual');
  assert.equal(copy.issuedByName, 'سارة الكاشير');
  assert.equal(copy.issuedByStaffId, 'EMP-7');
  assert.equal(copy.issuedByRole, 'كاشير');
  assert.equal(copy.status, 'accepted');
  assert.equal(copy.tokenUsed, true);
  assert.equal(copy.claimToken, 'DHM-ISS-2026-ABCD2345');
  assert.equal(copy.claimChannel, 'manual');
});

test('sender and recipient declarations both survive a peer transfer', async () => {
  const { buildSharedTransferDoc } = await import('./transferClaim');
  const { buildSenderDeclarationFields, buildCustomerDeclarationFields } = await import('./declaration');
  const sender = buildSenderDeclarationFields({
    source: snapshot, uid: 'uid-sender', nowIso: '2026-12-31T01:00:00.000Z',
  });
  const doc = buildSharedTransferDoc({ ...record, ...sender }, 'uid-sender');
  const snap = doc.warrantySnapshot as Record<string, unknown>;
  assert.equal(snap.senderDeclarationAccepted, true);
  assert.equal(snap.senderAcceptedByUid, 'uid-sender');
  assert.ok(String(snap.senderDeclarationText).includes('إخلاء مسؤولية المنصة'));
  // Top-level key list stays exactly what the rules allow.
  assert.deepEqual(Object.keys(doc).sort(), [
    'claimed', 'code', 'createdAt', 'docHash', 'expiresAt', 'fromOwner',
    'fromUid', 'id', 'originalInvoiceFingerprint', 'status', 'warrantyId',
    'warrantySnapshot',
  ]);
  const recipient = buildCustomerDeclarationFields({
    type: 'peer_to_peer', source: snapshot, uid: 'uid-buyer',
    phone: '0501234567', nowIso: '2026-12-31T02:00:00.000Z',
  });
  const copy = buildTransferredWarranty(
    { ...record, ...sender, warrantySnapshot: snap as unknown as Warranty },
    'المشتري', '2026-12-31T02:00:00.000Z', 'w-new', 'note', 'link', recipient
  );
  assert.equal(copy.senderDeclarationAccepted, true);
  assert.equal(copy.declarationAccepted, true);
  assert.equal(copy.declarationType, 'peer_to_peer');
  assert.equal(copy.acceptedByUid, 'uid-buyer');
  assert.notEqual(copy.senderDeclarationText, undefined);
});

test('accepted issued copy keeps merchant declaration and adds customer one', async () => {
  const { buildAcceptedIssuedWarranty } = await import('./transferClaim');
  const { buildCustomerDeclarationFields } = await import('./declaration');
  const issued = {
    ...record,
    code: 'DHM-ISS-2026-ABCD2345',
    warrantySnapshot: {
      ...record.warrantySnapshot,
      issuedByMerchant: true,
      productCondition: 'new' as const,
      merchantDeclarationAccepted: true,
      merchantDeclarationText: 'نص إقرار المنشأة',
      merchantAcceptedByUid: 'm-1',
    },
  };
  const declaration = buildCustomerDeclarationFields({
    type: 'merchant_to_customer', source: issued.warrantySnapshot,
    uid: 'uid-customer', phone: '0501234567', nowIso: '2026-12-31T03:00:00.000Z',
  });
  const copy = buildAcceptedIssuedWarranty(
    issued, '0501234567', '2026-12-31T03:00:00.000Z', 'w-iss-3', 'link', declaration
  );
  assert.equal(copy.merchantDeclarationText, 'نص إقرار المنشأة');
  assert.equal(copy.productCondition, 'new');
  assert.equal(copy.declarationAccepted, true);
  assert.equal(copy.acceptedByPhone, '0501234567');
});
