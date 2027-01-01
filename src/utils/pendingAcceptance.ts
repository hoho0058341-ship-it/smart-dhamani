/**
 * v113: one honest «بانتظار القبول» list.
 *
 * The dashboard tile used to redeem the first phone-inbox code directly,
 * so a single already-used / expired / self-issued code made the whole
 * tile look dead («هذا الكود استُخدم مسبقاً») and inflated the count.
 * These pure helpers classify inbox items so the tile opens a list of
 * the actual pending invoices, and only items that can really be
 * accepted (or are still being checked / unreachable) count.
 */

export type InboxCheckStatus =
  | 'checking'
  | 'ready'
  | 'unavailable'
  | 'claimed'
  | 'expired'
  | 'own-code'
  | 'not-found';

export interface InboxCheck {
  status: Exclude<InboxCheckStatus, 'checking'>;
  store?: string;
  product?: string;
  invoice?: string;
  purchase?: string;
  /** v121: product photo + ownership order the recipient will have. */
  productImageUrl?: string;
  ownerOrder?: number;
}

export interface PendingInboxLike {
  code: string;
  warrantyId?: string;
  merchantUid?: string;
  store?: string;
  product?: string;
  status?: string;
}

export interface PendingInboxEntry<T extends PendingInboxLike> {
  item: T;
  status: InboxCheckStatus;
  check?: InboxCheck;
}

/** Statuses that can never be accepted: shown with a reason, never counted. */
export function isInvalidInboxStatus(status: InboxCheckStatus): boolean {
  return (
    status === 'claimed' ||
    status === 'expired' ||
    status === 'own-code' ||
    status === 'not-found'
  );
}

/**
 * Countable = confirmed ready, still checking, or temporarily
 * unreachable (offline must not hide a real pending warranty).
 */
export function isCountableInboxStatus(status: InboxCheckStatus): boolean {
  return !isInvalidInboxStatus(status);
}

export function classifyPendingInbox<T extends PendingInboxLike>(
  items: T[],
  visibleWarranties: Array<{ id: string; claimCode?: string }>,
  currentUid: string | null | undefined,
  checks: Record<string, InboxCheck>,
  dismissedCodes: ReadonlySet<string>
): Array<PendingInboxEntry<T>> {
  const seenCodes = new Set<string>();
  const entries: Array<PendingInboxEntry<T>> = [];
  for (const item of Array.isArray(items) ? items : []) {
    const code = String(item?.code ?? '').trim();
    if (!code || seenCodes.has(code) || dismissedCodes.has(code)) continue;
    seenCodes.add(code);
    // Already in the customer's visible warranties: not pending inbox.
    if (
      visibleWarranties.some(
        (w) => (item.warrantyId && w.id === item.warrantyId) || w.claimCode === code
      )
    ) {
      continue;
    }
    if (item.status === 'claimed') {
      entries.push({ item, status: 'claimed' });
      continue;
    }
    // Issued by this same account acting as merchant: never self-accept,
    // whatever the shared code says.
    if (currentUid && item.merchantUid && item.merchantUid === currentUid) {
      entries.push({ item, status: 'own-code' });
      continue;
    }
    const check = checks[code];
    entries.push({ item, status: check ? check.status : 'checking', check });
  }
  return entries;
}

export function countPendingAcceptance<T extends PendingInboxLike>(
  incomingWarrantiesCount: number,
  entries: Array<PendingInboxEntry<T>>
): number {
  return (
    incomingWarrantiesCount +
    entries.filter((e) => isCountableInboxStatus(e.status)).length
  );
}
