import type { PendingTransferRecord, Warranty } from '../types/warranty';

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
}

/** Decide whether a shared transfer code may be claimed, and why not. */
export function transferClaimStatus(
  record: SharedTransferRecord | null | undefined,
  uid: string,
  nowMs: number = Date.now()
): TransferClaimStatus {
  if (!record) return 'not-found';
  if (record.claimed || (record as { status?: string }).status === 'claimed') return 'claimed';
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
  note: string
): Warranty {
  const snapshot = record.warrantySnapshot;
  const { receipt, ...rest } = snapshot as Warranty & { receipt?: unknown };
  void receipt;
  return {
    ...rest,
    id: newId,
    transferred: true,
    transferCode: record.code,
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
        action: 'transfer_claimed',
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
  delete snapshot.consumerPhone;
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
