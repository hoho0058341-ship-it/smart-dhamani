import type { PendingTransferRecord, Warranty } from '../types/warranty';
import { normalizePhone } from './acceptPhone';
import type { CustomerDeclarationFields } from './declaration';

/** Millis from an ISO string or a Firestore Timestamp-like value. */
export function toMillis(value: unknown): number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (value && typeof value === 'object') {
    const v = value as { toDate?: unknown; seconds?: unknown };
    if (typeof v.toDate === 'function') {
      try {
        const ms = (v.toDate as () => Date)().getTime();
        return Number.isNaN(ms) ? null : ms;
      } catch { return null; }
    }
    if (typeof v.seconds === 'number') return v.seconds * 1000;
  }
  return null;
}

export type TransferClaimStatus = 'ok' | 'not-found' | 'claimed' | 'expired' | 'own-code';

export interface SharedTransferRecord extends PendingTransferRecord {
  fromUid?: string;
  claimedByUid?: string;
  /** Burned one-time token: set together with claimed on acceptance. */
  tokenUsed?: boolean;
  claimChannel?: ClaimChannel;
  acceptedBy?: string;
  /** Recipient consent written atomically with the code burn. */
  declarationAccepted?: boolean;
  declarationType?: 'merchant_to_customer' | 'peer_to_peer';
  declarationVersion?: string;
  hasSerialNumber?: boolean;
  declarationText?: string;
  acceptedByUid?: string;
  acceptedByPhone?: string;
}

export type ClaimChannel = 'link' | 'qr' | 'manual' | 'banner' | 'in_app';

/**
 * Normalize a manually typed claim code: full DHM-ISS/DHM-TR codes and
 * the short DHM-XXXX form all resolve to the transfers/{code} document
 * id. Returns null for anything else so the UI can say so plainly.
 */
export function normalizeManualClaimCode(raw: string): string | null {
  const cleaned = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (/^DHM-(ISS|TR)-[A-Z0-9]+(-[A-Z0-9]+)*$/.test(cleaned)) return cleaned;
  if (/^DHM-[A-Z0-9]{4,10}$/.test(cleaned)) return cleaned;
  return null;
}

/** Decide whether a shared transfer code may be claimed, and why not. */
export function transferClaimStatus(
  record: SharedTransferRecord | null | undefined,
  uid: string,
  nowMs: number = Date.now()
): TransferClaimStatus {
  if (!record) return 'not-found';
  if (record.claimed || record.tokenUsed === true || (record as { status?: string }).status === 'claimed') return 'claimed';
  const expiresMs = toMillis(record.expiresAt);
  if (expiresMs === null || expiresMs <= nowMs) return 'expired';
  if (record.fromUid && record.fromUid === uid) return 'own-code';
  return 'ok';
}

/**
 * Build the recipient's copy of a transferred warranty: locked as
 * transferred, original invoice data and history preserved, no inline
 * receipt photo carried over (photos stay on the sender's device).
 */
export function buildTransferredWarranty(
  record: SharedTransferRecord,
  ownerLabel: string,
  transferredAtIso: string,
  newId: string,
  note: string,
  channel: ClaimChannel = 'manual',
  declaration?: CustomerDeclarationFields
): Warranty {
  const snapshot = record.warrantySnapshot;
  const { receipt, ...rest } = snapshot as Warranty & { receipt?: unknown };
  void receipt;
  return {
    ...rest,
    id: newId,
    transferred: true,
    transferCode: record.code,
    claimToken: record.code,
    tokenUsed: true,
    claimChannel: channel,
    acceptedAt: transferredAtIso,
    // Sender consent rides in the snapshot (or on the record itself for
    // a local transfer); recipient consent is added here under
    // declaration* so neither overwrites the other.
    ...(record.senderDeclarationAccepted
      ? {
          senderDeclarationAccepted: true,
          senderDeclarationType: record.senderDeclarationType,
          senderDeclarationVersion: record.senderDeclarationVersion,
          senderHasSerialNumber: record.senderHasSerialNumber,
          senderDeclarationText: record.senderDeclarationText,
          senderAcceptedAt: record.senderAcceptedAt,
          senderAcceptedByUid: record.senderAcceptedByUid,
          platformDisclaimerAccepted: true,
        }
      : {}),
    ...(declaration ?? {}),
    invoiceFingerprint: snapshot.invoiceFingerprint || record.originalInvoiceFingerprint,
    transferHistory: [
      {
        id: `tr-${newId}`,
        transferCode: record.code,
        fromOwner: record.fromOwner,
        toOwner: ownerLabel,
        transferredAt: transferredAtIso,
        originalInvoiceFingerprint: record.originalInvoiceFingerprint,
      },
      ...(snapshot.transferHistory ?? []),
    ],
    notes: snapshot.notes ? snapshot.notes : note,
    auditLog: [
      {
        id: `audit-${newId}`,
        action: 'transfer_accepted',
        at: transferredAtIso,
        details: record.code,
      },
      ...(((snapshot as Warranty).auditLog as unknown[]) ?? []),
    ],
  } as unknown as Warranty;
}

/**
 * Build exactly the document firestore.rules allows on transfers/{code}:
 * only the listed keys, claimed=false, fromUid = sender, and a snapshot
 * without the inline receipt photo or data-URL image. Any extra key or
 * a missing claimed/fromUid makes the rules refuse the publish — which
 * is why this shape is unit-tested against the rules' key list.
 */
export function buildSharedTransferDoc(
  record: PendingTransferRecord,
  uid: string
): Record<string, unknown> {
  const snapshot = { ...(record.warrantySnapshot as unknown as Record<string, unknown>) };
  delete snapshot.receipt;
  // Anyone who knows the code can read this doc: never carry phone
  // numbers or pending-code fields the recipient does not need.
  // Store-issued warranties keep the recipient number inside the
  // snapshot so acceptance can be strictly matched to it (the code
  // itself is the secret); peer transfers still strip phone numbers.
  if (snapshot.issuedByMerchant === true && typeof snapshot.consumerPhone === 'string') {
    snapshot.consumerPhone = normalizePhone(snapshot.consumerPhone) || snapshot.consumerPhone;
  } else {
    delete snapshot.consumerPhone;
  }
  // Route the consumer's future claims back to the issuing merchant:
  // the publisher uid is the merchant account for issued warranties.
  // An existing merchantId is preserved so a consumer peer-transferring
  // a merchant-issued warranty does not reroute claims to themselves.
  if (snapshot.issuedByMerchant === true && !snapshot.merchantId) {
    snapshot.merchantId = uid;
  }
  // Sender consent (peer transfer) travels inside the snapshot payload:
  // the shared doc's top-level key list is fixed by the rules, and the
  // recipient copy inherits senderDeclaration* from the snapshot.
  const senderFields = [
    'senderDeclarationAccepted', 'senderDeclarationType',
    'senderDeclarationVersion', 'senderHasSerialNumber',
    'senderDeclarationText', 'senderAcceptedAt', 'senderAcceptedByUid',
    'platformDisclaimerAccepted',
  ] as const;
  for (const k of senderFields) {
    const v = (record as unknown as Record<string, unknown>)[k];
    if (v !== undefined && v !== null) snapshot[k] = v;
  }
  // Schema mirrors are re-derived on read; dropping them keeps the
  // snapshot inside the rules' size cap now that declarations ride along.
  for (const k of ['invoiceNumber', 'productName', 'purchaseDate', 'expiryDate', 'transferId', 'extra']) {
    delete snapshot[k];
  }
  delete snapshot.transferredToPhone;
  delete snapshot.transferredToName;
  delete snapshot.pendingTransferCode;
  delete snapshot.pendingTransferExpiresAt;
  if (typeof snapshot.imageUrl === 'string' && snapshot.imageUrl.startsWith('data:')) {
    delete snapshot.imageUrl;
  }
  for (const key of Object.keys(snapshot)) {
    if (snapshot[key] === undefined || snapshot[key] === null) delete snapshot[key];
  }
  return {
    code: record.code,
    id: record.code,
    warrantyId: record.warrantyId,
    warrantySnapshot: snapshot,
    fromOwner: String(record.fromOwner ?? '').slice(0, 200),
    fromUid: uid,
    originalInvoiceFingerprint: String(record.originalInvoiceFingerprint ?? '').slice(0, 300),
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    claimed: false,
    status: 'pending',
    docHash: String(record.originalInvoiceFingerprint ?? '').slice(0, 300),
  };
}

/** Marker stored in claimedBy when the consumer rejects a store link. */
export const ISSUED_REJECT_PREFIX = '__rejected__:';

export function isIssuedSnapshot(snapshot: unknown): boolean {
  return Boolean(
    snapshot && typeof snapshot === 'object' &&
    (snapshot as { issuedByMerchant?: unknown }).issuedByMerchant === true
  );
}

/**
 * Consumer copy after accepting a store-issued link: locked merchant
 * warranty (issuedByMerchant + verified), no receipt photo carried over.
 */
export function buildAcceptedIssuedWarranty(
  record: SharedTransferRecord,
  consumerPhone: string,
  nowIso: string,
  newId: string,
  channel: ClaimChannel = 'link',
  declaration?: CustomerDeclarationFields
): Warranty {
  const snapshot = record.warrantySnapshot;
  // ownerId on the merchant's copy names the merchant, not the consumer:
  // carrying it over would make the consumer's own cloud copy fail the
  // ownerId == uid rules check. merchantId keeps the claim route instead.
  const { receipt, ownerId, ...rest } = snapshot as Warranty & {
    receipt?: unknown;
    ownerId?: unknown;
  };
  void receipt;
  void ownerId;
  const merchantId = snapshot.merchantId || record.fromUid;
  return {
    ...rest,
    ...(merchantId ? { merchantId } : {}),
    id: newId,
    consumerPhone: consumerPhone || rest.consumerPhone,
    issuedByMerchant: true,
    verifiedStore: true,
    verificationStatus: 'verified',
    deliveryStatus: 'claimed_via_qr',
    consumerAcceptanceStatus: 'accepted',
    consumerRejectionReason: undefined,
    consumerDecisionAt: nowIso,
    claimedAt: nowIso,
    claimCode: record.code,
    status: 'accepted',
    acceptedAt: nowIso,
    // Merchant declaration fields already ride in the snapshot spread;
    // customer consent is added under declaration*.
    ...(declaration ?? {}),
    claimToken: record.code,
    tokenUsed: true,
    claimChannel: channel,
    auditLog: [
      {
        id: `audit-${newId}`,
        action: 'issued_link_accepted',
        at: nowIso,
        details: record.code,
      },
      ...(((snapshot as Warranty).auditLog as unknown[]) ?? []),
    ],
  } as unknown as Warranty;
}
