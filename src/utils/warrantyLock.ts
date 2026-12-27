import type { Warranty } from '../types/warranty';

/** Verified (ZATCA) or transferred warranties have locked core data. */
export function isWarrantyLocked(w: Pick<Warranty, 'verifiedStore' | 'verificationStatus' | 'transferred' | 'transferredOut' | 'issuedByMerchant'>): boolean {
  return Boolean(w.transferred || w.transferredOut || w.issuedByMerchant || w.verifiedStore || w.verificationStatus === 'verified');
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
  'verificationIssues', 'issuedByMerchant',
] as const;

/**
 * Merge an edit into a locked warranty: core invoice data always comes
 * from the existing record; only notes (and the service history already
 * on the record) may change, and the change is audit-logged.
 */
export function applyLockedEdit(
  existing: Warranty,
  edit: { notes?: string },
  nowIso = new Date().toISOString()
): Warranty {
  const notes = (edit.notes ?? existing.notes).trim();
  const auditLog = [...(existing.auditLog ?? [])];
  if (notes !== existing.notes) {
    auditLog.push({
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      action: 'notes_updated',
      at: nowIso,
    });
  }
  return { ...existing, notes, auditLog };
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
