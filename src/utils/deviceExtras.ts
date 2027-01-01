import type { Claim, MerchantOffer, Warranty } from '../types/warranty';
import { normalizePhone } from './acceptPhone';

/* ---------- 1) Graded expiry milestones: 30 / 14 / 3 days ---------- */

/**
 * The single graded expiry milestone a warranty currently sits in, so the
 * consumer gets one clear alert per stage instead of a repeated generic
 * warning: 15–30 days left → 30, 4–14 → 14, 0–3 → 3. Expired warranties
 * (remainDays < 0) return null — they already get the «expired» alert.
 */
export function expiryMilestone(remainDays: number): 30 | 14 | 3 | null {
  if (!Number.isFinite(remainDays) || remainDays < 0) return null;
  if (remainDays <= 3) return 3;
  if (remainDays <= 14) return 14;
  if (remainDays <= 30) return 30;
  return null;
}

/* ---------- 2) Unified device maintenance timeline ---------- */

export interface DeviceTimelineEntry {
  id: string;
  /** YYYY-MM-DD (or ISO instant) used for display + sorting. */
  date: string;
  kind: 'claim' | 'service';
  description: string;
  /** Merchant / technician reply, when the entry carries one. */
  reply?: string;
  /** Raw status key of the source record (claim status or service status). */
  status?: string;
  refNumber?: string;
  source?: 'consumer' | 'merchant';
}

/**
 * Display-only merge: every claim filed for this warranty plus every
 * service-history record stored on it (the caller passes the warranty
 * already merged with the shared merchant maintenance archive), newest
 * first. Nothing is written back — no duplicate entry is ever created.
 */
export function buildDeviceTimeline(
  warranty: Warranty,
  claims: Claim[]
): DeviceTimelineEntry[] {
  const entries: DeviceTimelineEntry[] = [];
  for (const claim of claims) {
    if (claim.warrantyId !== warranty.id) continue;
    entries.push({
      id: `claim:${claim.id}`,
      date: claim.createdAt || claim.updatedAt || '',
      kind: 'claim',
      description: claim.issueDescription || '',
      reply: claim.technicalReply || claim.merchantReply || undefined,
      status: claim.merchantStatus || claim.status,
      refNumber: claim.refNumber,
    });
  }
  for (const rec of warranty.serviceHistory ?? []) {
    entries.push({
      id: `service:${rec.id}`,
      date: rec.date || rec.createdAt || '',
      kind: 'service',
      description: rec.faultDescription || '',
      reply: rec.notes || undefined,
      status: rec.status,
      source: rec.source,
    });
  }
  return entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/* ---------- 3) «New from a store» arrivals on the consumer dashboard --- */

export const SEEN_STORE_ARRIVALS_KEY = 'dhamani.seenStoreArrivals.v1';

export interface SeenStoreArrivals {
  baselineDone: boolean;
  ids: string[];
}

export function parseSeenStoreArrivals(raw: string | null): SeenStoreArrivals {
  if (!raw) return { baselineDone: false, ids: [] };
  try {
    const parsed = JSON.parse(raw) as Partial<SeenStoreArrivals>;
    return {
      baselineDone: parsed.baselineDone === true,
      ids: Array.isArray(parsed.ids) ? parsed.ids.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return { baselineDone: false, ids: [] };
  }
}

export function loadSeenStoreArrivals(): SeenStoreArrivals {
  try {
    return parseSeenStoreArrivals(window.localStorage.getItem(SEEN_STORE_ARRIVALS_KEY));
  } catch {
    return { baselineDone: false, ids: [] };
  }
}

export function saveSeenStoreArrivals(seen: SeenStoreArrivals): void {
  try {
    window.localStorage.setItem(
      SEEN_STORE_ARRIVALS_KEY,
      JSON.stringify({ baselineDone: seen.baselineDone, ids: seen.ids.slice(-500) })
    );
  } catch {
    // Storage may be unavailable (private mode); arrivals simply re-show.
  }
}

function isStoreIssued(w: Warranty): boolean {
  return Boolean(w.issuedByMerchant);
}

/**
 * Merchant-issued warranties that arrived after the baseline was taken.
 * Before the baseline exists, everything current is treated as the
 * baseline itself (returns [] and the caller persists all current ids),
 * so an existing user never sees a flood of «new» badges for old data.
 */
export function computeNewStoreArrivals(
  warranties: Warranty[],
  seen: SeenStoreArrivals
): Warranty[] {
  if (!seen.baselineDone) return [];
  const known = new Set(seen.ids);
  return warranties.filter((w) => isStoreIssued(w) && !known.has(w.id));
}

/* ---------- 4) WhatsApp claim share from the warranty card ---------- */

export function buildClaimWhatsAppText(
  warranty: Pick<Warranty, 'product' | 'store' | 'invoice'>,
  issue: string,
  lang: 'ar' | 'en' = 'ar'
): string {
  const cleanIssue = (issue || '').trim().slice(0, 1000);
  return lang === 'ar'
    ? [
        'طلب صيانة عبر «ضماني الذكي»:',
        `المنتج: ${warranty.product}`,
        `المتجر: ${warranty.store}`,
        `رقم الفاتورة: ${warranty.invoice || '—'}`,
        `وصف العطل: ${cleanIssue || '—'}`,
      ].join('\n')
    : [
        'Maintenance request via Smart Dhamani:',
        `Product: ${warranty.product}`,
        `Store: ${warranty.store}`,
        `Invoice: ${warranty.invoice || '—'}`,
        `Issue: ${cleanIssue || '—'}`,
      ].join('\n');
}

/**
 * wa.me link addressed to the store's saved phone when the warranty
 * carries one (storePhone), otherwise the generic share URL that lets
 * the consumer pick the contact. This is an optional side channel only;
 * the in-app claim flow is untouched.
 */
export function buildClaimWhatsAppUrl(
  warranty: Pick<Warranty, 'product' | 'store' | 'invoice' | 'storePhone'>,
  issue: string,
  lang: 'ar' | 'en' = 'ar'
): string {
  const text = encodeURIComponent(buildClaimWhatsAppText(warranty, issue, lang));
  const phone = warranty.storePhone ? normalizePhone(warranty.storePhone) : '';
  const digits = phone.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

/* ---------- 5) Offers related to one warranty/device ---------- */

/**
 * Active offers that belong to the same merchant as this warranty:
 * matched by merchant account uid when both sides carry it, otherwise
 * by exact store/merchant name. Visibility (audience/expiry) is the
 * caller's responsibility — pass only offers already visible to the
 * consumer.
 */
export function relatedOffersForWarranty(
  warranty: Pick<Warranty, 'merchantId' | 'store'>,
  offers: MerchantOffer[],
  todayISO: string
): MerchantOffer[] {
  return offers.filter((offer) => {
    if (offer.status !== 'active') return false;
    if (offer.validUntil && offer.validUntil < todayISO) return false;
    if (warranty.merchantId && offer.merchantUid) {
      return offer.merchantUid === warranty.merchantId;
    }
    return Boolean(offer.merchantName) && offer.merchantName === warranty.store;
  });
}
