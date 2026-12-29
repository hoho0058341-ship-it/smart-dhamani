import type { MerchantOffer } from '../types/warranty';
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
