/**
 * warrantyTransferService.ts
 * ----------------------------------------------------------------------------
 * Centralized, Firebase-Ready service for direct Merchant ↔ Consumer warranty
 * issuance, personal QR identification, backup cashier QR pickup, and
 * pending warranty auto-delivery on consumer sign-in.
 *
 * Runtime: real accounts; local cache plus Firestore sync on demand.
 * Simulates real-time transfers between Consumer & Merchant accounts inside
 * the same browser session.
 *
 * ============================================================================
 * FIREBASE FIRESTORE INTEGRATION GUIDE (For Real Multi-Device Sync)
 * ============================================================================
 * Collections to create in Firestore:
 *   1. `users/{userId}`
 *      - phone: string (normalized e.g. "0501234567")
 *      - fullName: string
 *      - role: 'consumer' | 'merchant'
 *      - merchantName?: string
 *      - merchantCR?: string
 *      - qrToken: string (unique personal ID encoded in Consumer QR)
 *      - updatedAt: Timestamp
 *
 *   2. `warranties/{warrantyId}`
 *      - ownerPhone: string (normalized consumer phone)
 *      - ownerUserId?: string (nullable when deliveryStatus === 'pending_claim')
 *      - merchantUserId: string
 *      - merchantName: string
 *      - merchantCR: string
 *      - deliveryStatus: 'delivered' | 'pending_claim' | 'claimed_via_qr'
 *      - claimCode?: string (indexed for fast cashier QR/code redemption)
 *      - claimExpiresAt?: Timestamp
 *      - serialNumber?: string (enforced unique via composite/transaction lock)
 *      - invoiceFingerprint: string (VAT|Invoice|Date duplicate key)
 *      - ...all remaining Warranty fields
 *
 * Firestore Security Rules tip:
 *   - Merchants can create docs in `warranties` where `request.auth.uid == resource.data.merchantUserId`
 *   - Consumers can read `warranties` where `resource.data.ownerPhone == getUserPhone(request.auth.uid)`
 *     OR claim a doc with a valid unexpired `claimCode` using a Firestore transaction.
 * ============================================================================
 */

import type {
  MerchantSettings,
  PortalSession,
  Warranty,
  WarrantyCategory,
} from '../types/warranty';
import { loadPortalAccounts } from '../utils/storage';
import { getTodayISODate } from '../utils/warrantyLogic';
import {
  computeInvoiceFingerprint,
  findDuplicateInvoice,
  findDuplicateSerial,
} from '../utils/zatcaDecoder';
import { applyOptionalDefaults, isSameInvoiceDuplicate, isUnspecifiedValue } from '../utils/quickChips';
import type { CustomerDeclarationFields } from '../utils/declaration';

export type WarrantyDeliveryStatus = 'delivered' | 'pending_claim' | 'claimed_via_qr';

export interface ConsumerIdentityQRPayload {
  type: 'DHM_CONSUMER_ID';
  phone: string;
  accountId: string;
  name?: string;
}

export interface IssuedWarrantyBackupQRPayload {
  type: 'DHM_WARRANTY_CLAIM';
  warrantyId: string;
  claimCode: string;
  product: string;
  brand: string;
  store: string;
  invoice: string;
  months: number;
  warrantyDays?: number;
  price: string;
  category: WarrantyCategory;
  purchase: string;
  consumerPhone: string;
  serialNumber?: string;
  vatNumber?: string;
  branch?: string;
  fp: string;
  exp: string;
}

export interface IssueWarrantyInput {
  consumerPhone: string;
  consumerAccountId?: string;
  product: string;
  invoice: string;
  months: number;
  /** Days-based warranty (يوم واحد/أيام); takes precedence over months. */
  warrantyDays?: number;
  category: WarrantyCategory;
  /** v127: product (default) or service — services hide owner-order. */
  warrantyKind?: 'product' | 'service';
  price: string;
  brand: string;
  serialNumber?: string;
  partNumber?: string;
  storePhone?: string;
  branch?: string;
  notes?: string;
  purchase?: string;
  previousAttemptId?: string;
}

export interface IssueWarrantyResult {
  ok: boolean;
  errorCode?: 'missing_fields' | 'duplicate_serial' | 'duplicate_invoice';
  warranty?: Warranty;
  deliveredImmediately?: boolean;
  backupQRString?: string;
}

export interface ClaimIssuedWarrantyResult {
  ok: boolean;
  errorCode?: 'empty' | 'invalid' | 'expired' | 'not_found';
  warranty?: Warranty;
}

const CONSUMER_QR_PREFIX = 'DHM-USER:';
const CLAIM_QR_PREFIX = 'DHM-CLAIM:';

/** Normalize Saudi mobile numbers into a consistent comparable format (e.g. 0501234567). */
export function normalizePhoneNumber(raw?: string | null): string {
  if (typeof raw !== 'string' || !raw) return '';
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+966')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('00966')) digits = '0' + digits.slice(5);
  else if (digits.startsWith('966') && digits.length >= 12) digits = '0' + digits.slice(3);
  else if (digits.startsWith('5') && digits.length === 9) digits = '0' + digits;
  return digits.trim();
}

/** Generate a short human-readable backup claim code (e.g. DHM-ISS-2026-A7K2). */
export function generateBackupClaimCode(): string {
  const year = new Date().getFullYear();
  // The code is the only secret in the temporary WhatsApp link, so it
  // needs real entropy: 8 crypto-random chars, not Math.random x4.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const suffix = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
  return `DHM-ISS-${year}-${suffix}`;
}

function toSafeBase64(text: string): string {
  try {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  } catch {
    return encodeURIComponent(text);
  }
}

function fromSafeBase64(encoded: string): string {
  try {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return decodeURIComponent(encoded);
  }
}

/** Encode a consumer's personal digital warranty ID QR payload. */
export function encodeConsumerQRPayload(input: {
  phone: string;
  accountId?: string;
  name?: string;
}): string {
  const normalizedPhone = normalizePhoneNumber(input.phone);
  const payload: ConsumerIdentityQRPayload = {
    type: 'DHM_CONSUMER_ID',
    phone: normalizedPhone,
    accountId: input.accountId || '',
    name: input.name?.trim() || undefined,
  };
  return `${CONSUMER_QR_PREFIX}${toSafeBase64(JSON.stringify(payload))}`;
}

/** Decode a scanned consumer personal QR payload (or raw DHM-USER JSON). */
export function decodeConsumerQRPayload(raw: string): ConsumerIdentityQRPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(CONSUMER_QR_PREFIX)) {
    try {
      const json = fromSafeBase64(trimmed.slice(CONSUMER_QR_PREFIX.length));
      const parsed = JSON.parse(json) as Partial<ConsumerIdentityQRPayload>;
      if (parsed.type === 'DHM_CONSUMER_ID' && typeof parsed.phone === 'string' && parsed.phone.trim()) {
        return {
          type: 'DHM_CONSUMER_ID',
          phone: normalizePhoneNumber(parsed.phone),
          accountId: parsed.accountId || '',
          name: parsed.name,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

/** Encode a temporary backup QR payload for a merchant-issued warranty. */
export function encodeIssuedWarrantyBackupQR(
  warranty: Warranty,
  claimCode: string,
  expiresAt: string
): string {
  const fp =
    warranty.invoiceFingerprint ||
    computeInvoiceFingerprint({
      vatNumber: warranty.vatNumber,
      store: warranty.store,
      invoice: warranty.invoice,
      purchase: warranty.purchase,
    });

  const payload: IssuedWarrantyBackupQRPayload = {
    type: 'DHM_WARRANTY_CLAIM',
    warrantyId: warranty.id,
    claimCode,
    product: warranty.product,
    brand: warranty.brand,
    store: warranty.store,
    invoice: warranty.invoice,
    months: warranty.months,
    warrantyDays: warranty.warrantyDays,
    price: warranty.price,
    category: warranty.category,
    purchase: warranty.purchase,
    consumerPhone: normalizePhoneNumber(warranty.consumerPhone),
    serialNumber: warranty.serialNumber,
    vatNumber: warranty.vatNumber,
    branch: warranty.branch,
    fp,
    exp: expiresAt,
  };
  return `${CLAIM_QR_PREFIX}${toSafeBase64(JSON.stringify(payload))}`;
}

/** Decode a temporary backup QR payload created by a merchant at checkout. */
export function decodeIssuedWarrantyBackupQR(raw: string): IssuedWarrantyBackupQRPayload | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(CLAIM_QR_PREFIX)) return null;
  try {
    const json = fromSafeBase64(trimmed.slice(CLAIM_QR_PREFIX.length));
    const parsed = JSON.parse(json) as Partial<IssuedWarrantyBackupQRPayload>;
    if (
      parsed.type === 'DHM_WARRANTY_CLAIM' &&
      typeof parsed.claimCode === 'string' &&
      typeof parsed.product === 'string' &&
      typeof parsed.store === 'string'
    ) {
      return parsed as IssuedWarrantyBackupQRPayload;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Check whether a consumer account with the given phone is registered locally.
 *
 * FIRESTORE REPLACEMENT:
 *   const q = query(collection(db, 'users'), where('phone', '==', normalized));
 *   const snap = await getDocs(q);
 *   return !snap.empty;
 */
export function isConsumerRegisteredLocally(phone: string): boolean {
  const normalized = normalizePhoneNumber(phone);
  if (!normalized) return false;
  const accounts = loadPortalAccounts();
  return accounts.some(
    (acc) => acc.role === 'consumer' && normalizePhoneNumber(acc.phone) === normalized
  );
}

/**
 * Issue a new digital warranty from the Merchant Portal and deliver it directly
 * to the consumer's account (or mark it `pending_claim` until they register/sign in).
 *
 * FIRESTORE REPLACEMENT:
 *   Use `runTransaction(db, async (tx) => { ... })` to:
 *   1. Check `warranties` collection for duplicate `serialNumber` or `invoiceFingerprint`.
 *   2. Lookup `users` collection by `ownerPhone`.
 *   3. Write the new doc to `warranties/{warrantyId}` with `deliveryStatus: matchedUser ? 'delivered' : 'pending_claim'`.
 *   4. Return the saved warranty + backup QR string for crowded-cashier fallback.
 */
export function issueAndSendWarranty(params: {
  merchantSession: PortalSession | null;
  merchantSettings: MerchantSettings;
  input: IssueWarrantyInput;
  existingWarranties: Warranty[];
}): IssueWarrantyResult {
  const { merchantSession, merchantSettings, input, existingWarranties } = params;
  const phone = normalizePhoneNumber(input.consumerPhone);
  // Product/brand/invoice/serial/part/contact/duration are all optional:
  // empty fields never block issuance; organized defaults apply instead.
  // Only the consumer phone (accept-link binding) and merchant name remain.
  const { fields: defaulted, usedDefault } = applyOptionalDefaults({
    product: input.product,
    brand: input.brand,
    invoice: input.invoice,
  });
  const product = defaulted.product;
  const invoice = defaulted.invoice;

  if (!phone) {
    return { ok: false, errorCode: 'missing_fields' };
  }

  const serialCleaned = input.serialNumber?.trim() || undefined;
  if (serialCleaned && findDuplicateSerial(existingWarranties, serialCleaned)) {
    return { ok: false, errorCode: 'duplicate_serial' };
  }

  const today = input.purchase?.trim() || getTodayISODate();
  const merchantName = merchantSession?.merchantName?.trim() || '';
  const merchantCR = merchantSession?.merchantCR?.trim() || '';
  if (!merchantName) return { ok: false, errorCode: 'missing_fields' };

  const dupInvoiceMatch = isUnspecifiedValue(invoice)
    ? undefined
    : findDuplicateInvoice(existingWarranties, {
        vatNumber: merchantSettings.vatNumber,
        store: merchantName,
        invoice,
        purchase: today,
      });
  if (
    dupInvoiceMatch &&
    isSameInvoiceDuplicate(dupInvoiceMatch, { product, serialNumber: serialCleaned })
  ) {
    return { ok: false, errorCode: 'duplicate_invoice' };
  }

  // Scanning the personal QR only captures phone/accountId. The warranty
  // is NOT in the consumer account until they open the one-time accept
  // link/QR and accept, so it must stay pending_claim until then.
  const deliveryStatus: WarrantyDeliveryStatus = 'pending_claim';

  const claimCode = generateBackupClaimCode();
  const claimExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const fingerprint = isUnspecifiedValue(invoice)
    ? ''
    : computeInvoiceFingerprint({
        vatNumber: merchantSettings.vatNumber,
        store: merchantName,
        invoice,
        purchase: today,
      });

  const warranty: Warranty = {
    id: `W-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 6)}`,
    product,
    brand: defaulted.brand,
    store: merchantName,
    branch: input.branch || merchantSession?.branch,
    storePhone: input.storePhone?.trim() || merchantSettings.supportPhone || merchantSession?.phone,
    invoice,
    vatNumber: merchantSettings.vatNumber || undefined,
    serialNumber: serialCleaned,
    partNumber: input.partNumber?.trim() || undefined,
    purchase: today,
    months: input.warrantyDays && input.warrantyDays > 0 ? 0 : Math.max(1, Number(input.months) || merchantSettings.defaultWarrantyMonths || 24),
    warrantyDays: input.warrantyDays && input.warrantyDays > 0 ? Math.min(3650, Math.trunc(input.warrantyDays)) : undefined,
    price: input.price.trim(),
    category: input.category,
    warrantyKind: input.warrantyKind === 'service' ? 'service' : 'product',
    notes: input.notes?.trim() || merchantSettings.receiptFooterNote || '',
    returnReminderEnabled: merchantSettings.autoReturnWindowDays > 0,
    // Defaults are not extracted/issued data: mark unverified so the
    // record stays editable until the store completes it later.
    verifiedStore: !usedDefault,
    verificationStatus: usedDefault ? undefined : 'verified',
    invoiceStatus: 'valid',
    invoiceFingerprint: fingerprint,
    consumerPhone: phone,
    merchantCR,
    merchantCity: merchantSettings.city || merchantSession?.city || undefined,
    merchantAddress: merchantSettings.address || undefined,
    issuedByMerchant: true,
    deliveryStatus,
    claimCode,
    claimExpiresAt,
    issuedToAccountId: input.consumerAccountId,
    claimedAt: undefined,
    consumerAcceptanceStatus: 'pending_acceptance',
    auditLog: input.previousAttemptId ? [{ id: `issue-${Date.now()}`, action: 'correct_resend', at: new Date().toISOString(), details: `previous:${input.previousAttemptId}` }] : undefined,
    createdAt: new Date().toISOString(),
  };

  const backupQRString = encodeIssuedWarrantyBackupQR(warranty, claimCode, claimExpiresAt);

  return {
    ok: true,
    warranty,
    deliveredImmediately: false,
    backupQRString,
  };
}

/**
 * Claim a pending/backup warranty via QR scan (`DHM-CLAIM:...`) or short claim code
 * (`DHM-ISS-2026-XXXX`). Works seamlessly even across browsers if the full QR payload
 * is scanned directly.
 *
 * FIRESTORE REPLACEMENT:
 *   Query `warranties` where `claimCode == code`, verify `claimExpiresAt > now`,
 *   then `updateDoc(ref, { ownerPhone: consumerPhone, ownerUserId, deliveryStatus: 'claimed_via_qr', claimedAt: serverTimestamp() })`.
 */
export function claimIssuedWarrantyByQROrCode(params: {
  rawInput: string;
  consumerPhone: string;
  existingWarranties: Warranty[];
}): ClaimIssuedWarrantyResult {
  const { rawInput, consumerPhone, existingWarranties } = params;
  const cleaned = rawInput.trim();
  if (!cleaned) return { ok: false, errorCode: 'empty' };

  const normalizedPhone = normalizePhoneNumber(consumerPhone);
  const nowIso = new Date().toISOString();

  // Case 1: Full backup QR payload (`DHM-CLAIM:...`)
  const decoded = decodeIssuedWarrantyBackupQR(cleaned);
  if (decoded) {
    if (decoded.exp && new Date(decoded.exp).getTime() <= Date.now()) {
      return { ok: false, errorCode: 'expired' };
    }

    const existing = existingWarranties.find(
      (w) => w.id === decoded.warrantyId || (w.claimCode && w.claimCode === decoded.claimCode)
    );
    if (existing) {
      return {
        ok: true,
        warranty: {
          ...existing,
          consumerPhone: normalizedPhone || existing.consumerPhone,
          deliveryStatus: 'claimed_via_qr',
          consumerAcceptanceStatus: 'pending_acceptance',
          consumerRejectionReason: undefined,
          consumerDecisionAt: undefined,
          claimedAt: nowIso,
        },
      };
    }

    // Reconstruct warranty from self-contained QR snapshot (enables cross-device scan)
    return {
      ok: true,
      warranty: {
        id: decoded.warrantyId,
        product: decoded.product,
        brand: decoded.brand,
        store: decoded.store,
        branch: decoded.branch,
        invoice: decoded.invoice,
        vatNumber: decoded.vatNumber,
        serialNumber: decoded.serialNumber,
        purchase: decoded.purchase,
        months: decoded.months,
        warrantyDays: decoded.warrantyDays,
        price: decoded.price,
        category: decoded.category,
        notes: '',
        verifiedStore: true,
        verificationStatus: 'verified',
        invoiceStatus: 'valid',
        invoiceFingerprint: decoded.fp,
        consumerPhone: normalizedPhone || decoded.consumerPhone,
        issuedByMerchant: true,
        deliveryStatus: 'claimed_via_qr',
        claimCode: decoded.claimCode,
        consumerAcceptanceStatus: 'pending_acceptance',
        consumerDecisionAt: undefined,
        claimedAt: nowIso,
        createdAt: getTodayISODate(),
      },
    };
  }

  // Case 2: Short backup claim code (`DHM-ISS-2026-XXXX`)
  const upperCode = cleaned.toUpperCase();
  const match = existingWarranties.find(
    (w) => w.claimCode && w.claimCode.toUpperCase() === upperCode
  );
  if (!match) return { ok: false, errorCode: 'not_found' };

  if (match.claimExpiresAt && new Date(match.claimExpiresAt).getTime() <= Date.now()) {
    return { ok: false, errorCode: 'expired' };
  }

  return {
    ok: true,
    warranty: {
      ...match,
      consumerPhone: normalizedPhone || match.consumerPhone,
      deliveryStatus: 'claimed_via_qr',
      consumerAcceptanceStatus: 'pending_acceptance',
      consumerRejectionReason: undefined,
      consumerDecisionAt: undefined,
      claimedAt: nowIso,
    },
  };
}

/**
 * Auto-deliver pending warranties when a consumer signs in with a matching phone number.
 *
 * FIRESTORE REPLACEMENT:
 *   Attach `onSnapshot(query(collection(db, 'warranties'), where('ownerPhone', '==', normalizedPhone)))`
 *   in a React effect inside App.tsx to stream incoming merchant warranties in real time.
 */
export function syncPendingWarrantiesForConsumer(params: {
  consumerPhone: string;
  warranties: Warranty[];
}): { updated: Warranty[]; newlyDeliveredCount: number } {
  const normalizedPhone = normalizePhoneNumber(params.consumerPhone);
  if (!normalizedPhone) return { updated: params.warranties, newlyDeliveredCount: 0 };

  let newlyDeliveredCount = 0;
  const nowIso = new Date().toISOString();
  const updated = params.warranties.map((w) => {
    if (
      w.issuedByMerchant &&
      w.deliveryStatus === 'pending_claim' &&
      normalizePhoneNumber(w.consumerPhone) === normalizedPhone
    ) {
      newlyDeliveredCount += 1;
      return {
        ...w,
        deliveryStatus: 'delivered' as const,
        consumerAcceptanceStatus: w.consumerAcceptanceStatus ?? 'pending_acceptance',
        claimedAt: nowIso,
      };
    }
    return w;
  });

  return { updated, newlyDeliveredCount };
}

/**
 * Mark an incoming merchant-issued warranty as accepted & verified by the consumer.
 *
 * FIRESTORE REPLACEMENT:
 *   await updateDoc(doc(db, 'warranties', warranty.id), {
 *     deliveryStatus: 'delivered',
 *     consumerAcceptanceStatus: 'accepted',
 *     consumerRejectionReason: deleteField(),
 *     consumerDecisionAt: serverTimestamp(),
 *   });
 */
export function acceptIncomingWarranty(
  warranty: Warranty,
  declaration?: CustomerDeclarationFields
): Warranty {
  const nowIso = declaration?.acceptedAt || new Date().toISOString();
  return {
    ...warranty,
    ...(declaration ?? {}),
    deliveryStatus: 'delivered',
    verifiedStore: true,
    consumerAcceptanceStatus: 'accepted',
    consumerRejectionReason: undefined,
    consumerDecisionAt: nowIso,
    claimedAt: warranty.claimedAt || nowIso,
  };
}

/**
 * Record consumer rejection of a mismatched incoming warranty while keeping it
 * outside active warranties.
 *
 * FIRESTORE REPLACEMENT:
 *   await updateDoc(doc(db, 'warranties', warranty.id), {
 *     consumerAcceptanceStatus: 'rejected',
 *     consumerRejectionReason: reason,
 *     consumerDecisionAt: serverTimestamp(),
 *   });
 */
export function rejectIncomingWarranty(warranty: Warranty, reason: string): Warranty {
  return {
    ...warranty,
    consumerAcceptanceStatus: 'rejected',
    consumerRejectionReason: String(reason ?? '').trim() || 'غير مطابق للمواصفات',
    consumerDecisionAt: new Date().toISOString(),
  };
}

export function isWarrantyPendingAcceptance(warranty?: Warranty | null): boolean {
  if (!warranty || typeof warranty !== 'object') return false;
  return Boolean(
    warranty.issuedByMerchant && warranty.consumerAcceptanceStatus === 'pending_acceptance'
  );
}

/**
 * v83: warranties shown for review/acceptance. These already belong to the
 * signed-in user's visible list, so never filter by session phone here —
 * a format mismatch made the review modal open empty. Phone matching is
 * enforced inside the modal before acceptance.
 */
export function selectIncomingPendingWarranties<T extends Warranty>(
  warranties: T[],
  initialId?: string | null,
  currentUid?: string | null
): T[] {
  // Same Firebase account in both apps: the merchant's own issued records
  // live under users/{uid}/warranties, so this app reads them back. They are
  // NOT incoming customer warranties and must never show for self-acceptance.
  const isSelfIssued = (w: T) =>
    !!currentUid &&
    ((w as { merchantId?: string }).merchantId === currentUid ||
      (w as { ownerId?: string }).ownerId === currentUid);
  const pending = (Array.isArray(warranties) ? warranties : []).filter(
    (w) => isWarrantyPendingAcceptance(w) && !isSelfIssued(w)
  );
  if (initialId && !pending.some((w) => w.id === initialId)) {
    const clicked = (warranties || []).filter(
      (w) =>
        w &&
        w.id === initialId &&
        w.consumerAcceptanceStatus === 'pending_acceptance' &&
        !isSelfIssued(w)
    );
    return [...clicked, ...pending];
  }
  return pending;
}

export function isWarrantyRejectedByConsumer(warranty?: Warranty | null): boolean {
  if (!warranty || typeof warranty !== 'object') return false;
  return warranty.consumerAcceptanceStatus === 'rejected';
}

