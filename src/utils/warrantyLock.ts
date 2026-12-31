import type { Warranty } from '../types/warranty';

/** Verified (ZATCA) or transferred warranties have locked core data. */
export function isWarrantyLocked(w: Pick<Warranty, 'verifiedStore' | 'verificationStatus' | 'transferred' | 'transferredOut' | 'issuedByMerchant' | 'zatcaLocked' | 'storeConfirmed'>): boolean {
  return Boolean(w.transferred || w.transferredOut || w.issuedByMerchant || w.storeConfirmed || w.verifiedStore || w.zatcaLocked || w.verificationStatus === 'verified');
}

/** Transferred-out seller copy: archive only, not even notes may change. */
export function isArchiveOnly(w: Pick<Warranty, 'transferredOut'>): boolean {
  return Boolean(w.transferredOut);
}

export const LOCKED_CORE_FIELDS = [
  'product', 'brand', 'store', 'branch', 'invoice', 'vatNumber', 'vatAmount',
  'invoiceTime', 'serialNumber', 'storePhone', 'purchase', 'months', 'price',
  'category', 'receiptMeta', 'imageUrl', 'verifiedStore', 'verificationStatus',
  'transferred', 'invoiceFingerprint', 'storePhone', 'receiptUrl',
  'receiptPath', 'consumerPhone', 'merchantCR', 'zatcaSignaturePresent',
  'verificationIssues', 'issuedByMerchant', 'zatcaLocked', 'warrantyDays', 'storeConfirmed',
  'confirmedByMerchantName', 'confirmedByMerchantUid', 'confirmedAt',
  'confirmationRequestCode',
] as const;

/**
 * Merge an edit into a locked warranty: core invoice data always comes
 * from the existing record; only notes (and the service history already
 * on the record) may change, and the change is audit-logged.
 */
export function applyLockedEdit(
  existing: Warranty,
  edit: { notes?: string; consumerNote?: string },
  nowIso = new Date().toISOString()
): Warranty {
  // Merchant terms/notes are read-only: a locked edit only ever writes
  // the consumer's separate personal note, never the official text.
  const consumerNote = (edit.consumerNote ?? edit.notes ?? existing.consumerNote ?? '').trim();
  const auditLog = [...(existing.auditLog ?? [])];
  if (consumerNote !== (existing.consumerNote ?? '')) {
    auditLog.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action: 'consumer_note_updated',
      at: nowIso,
    });
  }
  return { ...existing, consumerNote: consumerNote || undefined, auditLog };
}

/** Soft delete for merchant-received warranties: hide from consumer only. */
export function hideWarrantyFromConsumer(
  existing: Warranty,
  nowIso = new Date().toISOString()
): Warranty {
  return appendAudit(
    { ...existing, hiddenFromConsumerAt: nowIso },
    'hidden_from_consumer',
    undefined,
    nowIso
  );
}

export function isHiddenFromConsumer(w: Pick<Warranty, 'hiddenFromConsumerAt'>): boolean {
  return Boolean(w.hiddenFromConsumerAt);
}

export function appendAudit(
  w: Warranty,
  action: string,
  details?: string,
  nowIso = new Date().toISOString()
): Warranty {
  return {
    ...w,
    auditLog: [
      ...(w.auditLog ?? []),
      { id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, action, at: nowIso, details },
    ],
  };
}
