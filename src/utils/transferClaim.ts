import type { PendingTransferRecord, Warranty } from '../types/warranty';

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
  if (new Date(record.expiresAt).getTime() <= nowMs) return 'expired';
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
  todayISO: string,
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
        transferredAt: todayISO,
        originalInvoiceFingerprint: record.originalInvoiceFingerprint,
      },
      ...(snapshot.transferHistory ?? []),
    ],
    notes: snapshot.notes ? snapshot.notes : note,
    auditLog: [
      {
        id: `audit-${newId}`,
        action: 'transfer_claimed',
        at: todayISO,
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
