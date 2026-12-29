import type { MerchantOffer, OfferRedemption } from '../types/warranty';
import { normalizePhone } from './acceptPhone';

/**
 * Merchant offers used to live only in the merchant device's
 * localStorage, so a published offer never reached any customer
 * (Hassan, 2026-12-29). Offers are now also published to the shared
 * Firestore `offers/{id}` collection; offers aimed at one mobile
 * number additionally land in `offerInbox/{normalizedPhone}/offers/{id}`
 * so only that customer (rules check the profile phone) can read them.
 * There is no server push on the free Spark plan: the customer sees
 * the offer when they open the app or press refresh.
 */

export function buildSharedOfferDoc(
  offer: MerchantOffer,
  merchantUid: string
): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    id: offer.id,
    merchantUid,
    merchantName: offer.merchantName,
    merchantCR: offer.merchantCR,
    title: offer.title,
    description: offer.description,
    offerType: offer.offerType,
    discountValue: offer.discountValue,
    promoCode: offer.promoCode,
    targetAudience: offer.targetAudience,
    category: offer.category ?? 'أخرى',
    validUntil: offer.validUntil,
    // End of the expiry day (Asia/Riyadh) as epoch ms so Firestore rules
    // can refuse a redemption after expiry without parsing the date text.
    validUntilMs: Date.parse(`${offer.validUntil}T23:59:59+03:00`),
    status: offer.status,
    createdAt: offer.createdAt,
  };
  if (offer.targetAudience === 'specific_phone') {
    doc.targetPhone = offer.targetPhone ?? '';
    doc.targetPhoneNormalized = normalizePhone(offer.targetPhone);
  }
  return doc;
}

/** Inbox path segment for a targeted offer, or '' when not routable. */
export function offerInboxPhone(offer: MerchantOffer): string {
  if (offer.targetAudience !== 'specific_phone') return '';
  return normalizePhone(offer.targetPhone);
}

/** Remote (cloud) copy wins by id; local-only offers are kept. */
export function mergeOffers(
  local: MerchantOffer[],
  remote: MerchantOffer[]
): MerchantOffer[] {
  const byId = new Map<string, MerchantOffer>();
  for (const offer of local) byId.set(offer.id, offer);
  for (const offer of remote) byId.set(offer.id, { ...byId.get(offer.id), ...offer });
  return [...byId.values()].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
}

/** Active, unexpired, and aimed at everyone or at this customer's phone. */
export function isOfferVisibleTo(
  offer: MerchantOffer,
  consumerPhone: string | undefined,
  todayISO: string
): boolean {
  if (offer.status !== 'active') return false;
  if (offer.validUntil && offer.validUntil < todayISO) return false;
  if (offer.targetAudience === 'specific_phone') {
    const target = normalizePhone(offer.targetPhone);
    return Boolean(target) && target === normalizePhone(consumerPhone);
  }
  return true;
}

/* ---------- Offer redemption (استخدام / استبدال العرض) ---------- */

/**
 * The consumer's dynamic QR carries the unique redemption identity
 * (offerId + consumerId + couponCode + timestamp). The merchant scans
 * it, and confirmation writes offer_redemptions/{offerId__consumerId}
 * inside a transaction: the deterministic id makes a second use of the
 * same offer by the same customer impossible, even from a screenshot
 * of an old QR.
 */
export interface OfferRedemptionPayload {
  offerId: string;
  consumerId: string;
  couponCode: string;
  timestamp: number;
}

export const OFFER_QR_PREFIX = 'DHM-OFFER:';

export function buildOfferRedemptionPayload(
  offer: MerchantOffer,
  consumerId: string,
  timestamp: number = Date.now()
): string {
  const payload: OfferRedemptionPayload = {
    offerId: offer.id,
    consumerId,
    couponCode: offer.promoCode,
    timestamp,
  };
  return OFFER_QR_PREFIX + JSON.stringify(payload);
}

export function parseOfferRedemptionPayload(
  raw: string
): OfferRedemptionPayload | null {
  const text = raw.trim();
  if (!text.startsWith(OFFER_QR_PREFIX)) return null;
  try {
    const parsed = JSON.parse(text.slice(OFFER_QR_PREFIX.length)) as Partial<
      OfferRedemptionPayload
    >;
    if (
      typeof parsed.offerId !== 'string' || !parsed.offerId ||
      typeof parsed.consumerId !== 'string' || !parsed.consumerId ||
      typeof parsed.couponCode !== 'string' || !parsed.couponCode ||
      typeof parsed.timestamp !== 'number' || !Number.isFinite(parsed.timestamp)
    ) {
      return null;
    }
    return {
      offerId: parsed.offerId,
      consumerId: parsed.consumerId,
      couponCode: parsed.couponCode,
      timestamp: parsed.timestamp,
    };
  } catch {
    return null;
  }
}

/** Deterministic redemption doc id: one use per customer per offer. */
export function offerRedemptionDocId(offerId: string, consumerId: string): string {
  return `${offerId}__${consumerId}`;
}

export type RedemptionCheck =
  | { ok: true }
  | { ok: false; reason: 'not-mine' | 'expired-or-used' | 'coupon-mismatch' };

/**
 * Merchant-side verification before confirming: the offer belongs to
 * this store, is still active and unexpired, the coupon matches, and
 * this customer has not redeemed it before.
 */
export function checkOfferRedemption(
  offer: MerchantOffer,
  payload: OfferRedemptionPayload,
  merchantUid: string,
  alreadyRedeemed: boolean,
  todayISO: string
): RedemptionCheck {
  if (!offer.merchantUid || offer.merchantUid !== merchantUid) {
    return { ok: false, reason: 'not-mine' };
  }
  if (payload.couponCode !== offer.promoCode) {
    return { ok: false, reason: 'coupon-mismatch' };
  }
  if (
    alreadyRedeemed ||
    offer.status !== 'active' ||
    (offer.validUntil && offer.validUntil < todayISO)
  ) {
    return { ok: false, reason: 'expired-or-used' };
  }
  return { ok: true };
}

export function buildOfferRedemptionDoc(
  offer: MerchantOffer,
  payload: OfferRedemptionPayload,
  redeemedAtISO: string
): OfferRedemption {
  return {
    id: offerRedemptionDocId(offer.id, payload.consumerId),
    offerId: offer.id,
    merchantUid: offer.merchantUid ?? '',
    consumerId: payload.consumerId,
    couponCode: payload.couponCode,
    discountValue: offer.discountValue,
    offerTitle: offer.title,
    redeemedAt: redeemedAtISO,
  };
}
