/** Pure helpers for cloud sync (unit-tested, no Firebase imports). */
import { DECLARATION_FIELDS } from './declaration';

/** Saudi VAT number: 15 digits, starts and ends with 3. */
export function isValidSaudiVat(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const digits = value.replace(/[\s-]/g, '');
  // Reject placeholder patterns like 300000000000003 (all zeros inside).
  if (/^30+3$/.test(digits)) return false;
  return /^3\d{13}3$/.test(digits);
}

/** Keep only a valid VAT number; fake/placeholder/invalid values become undefined. */
export function sanitizeVatNumber(value: unknown): string | undefined {
  if (!isValidSaudiVat(value)) return undefined;
  return (value as string).replace(/[\s-]/g, '');
}

type WithId = { id: string; updatedAt?: unknown; createdAt?: unknown };

function stamp(r: WithId): string {
  const v = r.updatedAt ?? r.createdAt;
  return typeof v === 'string' ? v : '';
}

/**
 * Union of local + cloud records by id. Nothing local is lost when the
 * cloud copy is older/empty; on conflict the newer updatedAt wins
 * (local wins ties, since it holds the latest on-device edits).
 */
export function mergeById<T extends WithId>(local: T[], cloud: T[]): T[] {
  const byId = new Map<string, T>();
  for (const r of cloud) byId.set(r.id, r);
  for (const r of local) {
    const existing = byId.get(r.id);
    if (!existing || stamp(r) >= stamp(existing)) byId.set(r.id, r);
    // A terminal consumer decision (accepted/rejected) never regresses
    // to pending_acceptance through a stale cloud/local copy.
    const winner = byId.get(r.id) as T & { consumerAcceptanceStatus?: string };
    const loser = (winner === r ? existing : r) as (T & { consumerAcceptanceStatus?: string; consumerRejectionReason?: string; consumerDecisionAt?: string }) | undefined;
    if (winner.consumerAcceptanceStatus === 'pending_acceptance' && loser && (loser.consumerAcceptanceStatus === 'accepted' || loser.consumerAcceptanceStatus === 'rejected')) {
      byId.set(r.id, { ...winner, consumerAcceptanceStatus: loser.consumerAcceptanceStatus, consumerRejectionReason: loser.consumerRejectionReason, consumerDecisionAt: loser.consumerDecisionAt } as T);
    }
    // Soft delete (hidden from consumer) never un-hides via a stale copy.
    const w2 = byId.get(r.id) as T & { hiddenFromConsumerAt?: string };
    const hiddenAt = (r as { hiddenFromConsumerAt?: string }).hiddenFromConsumerAt
      || (existing as { hiddenFromConsumerAt?: string } | undefined)?.hiddenFromConsumerAt;
    if (hiddenAt && !w2.hiddenFromConsumerAt) {
      byId.set(r.id, { ...w2, hiddenFromConsumerAt: hiddenAt } as T);
    }
    // A recorded legal declaration never disappears through a stale copy
    // that predates it: fill any declaration field the winner lacks.
    const w3 = byId.get(r.id) as Record<string, unknown>;
    const other = (winner === r ? existing : r) as Record<string, unknown> | undefined;
    if (other) {
      const filled: Record<string, unknown> = { ...w3 };
      let changed = false;
      for (const k of DECLARATION_FIELDS) {
        if ((filled[k] === undefined || filled[k] === null) &&
            other[k] !== undefined && other[k] !== null) {
          filled[k] = other[k];
          changed = true;
        }
      }
      if (changed) byId.set(r.id, filled as T);
    }
  }
  return [...byId.values()];
}

/**
 * Merge local + cloud, dropping only records the user explicitly deleted
 * (tombstones). An empty side never wipes the other: reinstalling the app
 * (empty local) restores from cloud, and an empty cloud never deletes
 * local records.
 */
export function mergeWithTombstones<T extends WithId>(
  local: T[],
  cloud: T[],
  deletedIds: Iterable<string>
): T[] {
  const dead = new Set(deletedIds);
  return mergeById(local, cloud).filter((r) => !dead.has(r.id));
}

type TransferSnapshot<T extends WithId> = {
  warrantyId: string;
  claimed?: boolean;
  warrantySnapshot?: T | null;
};

/**
 * Sender-side recovery: creating/publishing a transfer code must never
 * make the sender's warranty disappear. If the warranty is missing from
 * both the device and the account copy (e.g. it was only ever local and
 * the browser container changed), restore it from the unclaimed transfer
 * snapshot stored under the sender's own account. A claimed transfer is
 * never restored — ownership really moved — and explicit deletions
 * (tombstones) always win.
 */
export function restoreMissingFromTransfers<T extends WithId>(
  warranties: T[],
  transfers: Array<TransferSnapshot<T>>,
  deletedIds: Iterable<string>
): T[] {
  const dead = new Set(deletedIds);
  const present = new Set(warranties.map((w) => w.id));
  const restored: T[] = [];
  for (const t of transfers) {
    const snap = t.warrantySnapshot;
    if (!snap || t.claimed) continue;
    if ((snap as { issuedByMerchant?: unknown }).issuedByMerchant) continue;
    if (present.has(t.warrantyId) || present.has(snap.id)) continue;
    if (dead.has(t.warrantyId) || dead.has(snap.id)) continue;
    restored.push(snap);
    present.add(snap.id);
  }
  return restored.length ? [...restored, ...warranties] : warranties;
}
