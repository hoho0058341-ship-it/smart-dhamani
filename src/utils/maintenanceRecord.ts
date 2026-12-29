import type { Claim, ServiceRecord, Warranty } from '../types/warranty';
import { toMerchantServiceRecord } from './merchantClaim';

/**
 * Shared merchant maintenance archive: maintenanceRecords/{id}.
 * Canonical document the merchant creates (firestore.rules binds it to
 * an accepted merchant-issued warranty or to the consumer's own claim):
 * { id, action:'maintenance_added', merchantId, consumerUid, warrantyId
 *   (merchant original id), invoice, store, claimId?, date,
 *   faultDescription, status:'in_repair'|'repaired'|'replaced', notes?,
 *   createdAt }
 * The consumer's accepted copy has a different local id, so entries are
 * matched to a local warranty by claimId, by warrantyId, or by
 * merchantId + invoice — never by product name alone.
 */
export interface SharedMaintenanceEntry {
  id: string;
  warrantyId?: string;
  merchantId?: string;
  invoice?: string;
  store?: string;
  claimId?: string;
  record: ServiceRecord;
}

function capped(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

export function toSharedMaintenanceEntry(
  id: string,
  data: Record<string, unknown>
): SharedMaintenanceEntry | null {
  const record = toMerchantServiceRecord(id, {
    ...data,
    id,
    merchantName: capped(data.merchantName, 300) || capped(data.store, 300),
  });
  if (!record) return null;
  return {
    id,
    warrantyId: capped(data.warrantyId, 200) || undefined,
    merchantId: capped(data.merchantId, 128) || undefined,
    invoice: capped(data.invoice, 200) || undefined,
    store: capped(data.store, 300) || undefined,
    claimId: capped(data.claimId, 200) || record.claimId,
    record: { ...record, claimId: capped(data.claimId, 200) || record.claimId },
  };
}

function entryMatchesWarranty(
  entry: SharedMaintenanceEntry,
  warranty: Warranty,
  claims: Claim[]
): boolean {
  if (entry.warrantyId && entry.warrantyId === warranty.id) return true;
  if (entry.claimId) {
    const claim = claims.find((c) => c.id === entry.claimId);
    if (claim && claim.warrantyId === warranty.id) return true;
  }
  return Boolean(
    entry.merchantId &&
      warranty.merchantId === entry.merchantId &&
      entry.invoice &&
      warranty.invoice === entry.invoice
  );
}

/**
 * Display-only merge for the consumer archive: merchant entries join
 * the warranty's own serviceHistory (deduped by record id, newest
 * first) and appear in the audit log as maintenance_added. The stored
 * warranty is not mutated and nothing is uploaded by this merge.
 */
export function withMerchantMaintenance(
  warranty: Warranty,
  entries: SharedMaintenanceEntry[],
  claims: Claim[]
): Warranty {
  const mine = entries.filter((e) => entryMatchesWarranty(e, warranty, claims));
  if (mine.length === 0) return warranty;
  const existing = warranty.serviceHistory ?? [];
  const known = new Set(existing.map((r) => r.id));
  const added = mine.map((e) => e.record).filter((r) => !known.has(r.id));
  if (added.length === 0) return warranty;
  const auditKnown = new Set((warranty.auditLog ?? []).map((a) => a.id));
  const auditAdded = added
    .filter((r) => !auditKnown.has(`audit-maint-${r.id}`))
    .map((r) => ({
      id: `audit-maint-${r.id}`,
      action: 'maintenance_added',
      at: r.createdAt || r.date,
      details: r.faultDescription,
    }));
  return {
    ...warranty,
    serviceHistory: [...added, ...existing].sort((a, b) =>
      (b.date || b.createdAt).localeCompare(a.date || a.createdAt)
    ),
    auditLog: [...(warranty.auditLog ?? []), ...auditAdded],
  };
}
