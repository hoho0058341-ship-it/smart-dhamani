/** Pure helpers for cloud sync (unit-tested, no Firebase imports). */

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
