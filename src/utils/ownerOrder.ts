import type { TransferHistoryEntry, Warranty } from '../types/warranty';

/**
 * ترتيب المالك (v121): anti-fraud ownership order, computed only from
 * the warranty's documented transfer trail. The original buyer is the
 * first owner; every completed, accepted transfer adds exactly one.
 * A transfer entry exists only after the recipient claimed the code
 * (buildTransferredWarranty), so rejected/pending/expired transfers —
 * which never produce an entry — are never counted. A merchant-issued
 * warranty adds no entry on acceptance (buildAcceptedIssuedWarranty),
 * so the receiving customer is correctly the first owner.
 */
export function completedTransfers(
  warranty: Pick<Warranty, 'transferHistory'>
): TransferHistoryEntry[] {
  return (warranty.transferHistory ?? []).filter(
    (e) => Boolean(e) && typeof e.transferredAt === 'string' && e.transferredAt.length > 0
  );
}

export function countCompletedTransfers(warranty: Pick<Warranty, 'transferHistory'>): number {
  return completedTransfers(warranty).length;
}

/** 1 for the original buyer, +1 per completed transfer. */
export function ownerOrderOf(warranty: Pick<Warranty, 'transferHistory'>): number {
  return 1 + countCompletedTransfers(warranty);
}

/**
 * v127: a SERVICE warranty (تغيير زيت / صيانة — chosen by the merchant
 * at issuance, `warrantyKind: 'service'`) has no resalable item and no
 * ownership chain, so every owner-order display is hidden for it.
 * Anything else — 'product', or the field absent on all pre-v127
 * warranties — is a product and keeps the badge exactly as before.
 */
export function isServiceWarranty(
  warranty: Pick<Warranty, 'warrantyKind'> | null | undefined
): boolean {
  return warranty?.warrantyKind === 'service';
}

/** True when the owner-order badge/section should render for this warranty. */
export function showsOwnerOrder(
  warranty: Pick<Warranty, 'warrantyKind'> | null | undefined
): boolean {
  return !isServiceWarranty(warranty);
}

/**
 * Order the recipient of an incoming peer transfer WILL have once he
 * accepts: the snapshot's own order + 1. Shown in «مراجعة وقبول»
 * before he agrees, so a seller cannot claim to be the first owner
 * when the documented trail says otherwise.
 */
export function prospectiveOwnerOrder(snapshot: Pick<Warranty, 'transferHistory'>): number {
  return ownerOrderOf(snapshot) + 1;
}

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
] as const;

export function ownerOrdinalLabel(order: number): string {
  if (order >= 1 && order <= ARABIC_ORDINALS.length) return ARABIC_ORDINALS[order - 1];
  return `رقم ${order}`;
}

/** «أنت المالك الأول» — the exact badge wording for the current owner. */
export function ownerBadgeText(order: number, lang: 'ar' | 'en'): string {
  if (lang === 'ar') return `أنت المالك ${ownerOrdinalLabel(order)}`;
  return `You are owner #${order}`;
}

/** Ownership trail for the device page: dates only, no identities. */
export function ownershipHistory(
  warranty: Pick<Warranty, 'transferHistory'>
): Array<{ transferredAt: string; resultingOrder: number }> {
  const entries = [...completedTransfers(warranty)].sort((a, b) =>
    a.transferredAt < b.transferredAt ? -1 : a.transferredAt > b.transferredAt ? 1 : 0
  );
  return entries.map((e, i) => ({ transferredAt: e.transferredAt, resultingOrder: i + 2 }));
}
