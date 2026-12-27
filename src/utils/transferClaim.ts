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
  if (record.claimed) return 'claimed';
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
  } as Warranty;
}
