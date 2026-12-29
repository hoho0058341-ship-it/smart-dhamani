// WhatsApp + QR transfer link, adapted from Hassan's supplied snippet.
// The link carries only the existing DHM-TR code; claiming still goes
// through transfers/{code} with its one-time rules. No new collection
// and no direct ownership change.
import { getSiteBaseUrl } from './siteUrl';

export function buildTransferAcceptUrl(code: string, base = getSiteBaseUrl()): string {
  return `${base}?t=${encodeURIComponent(code.trim())}`;
}

export function parseTransferCodeFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const code = (params.get('t') || params.get('code') || '').trim();
    return /^DHM-TR-[A-Z0-9-]+$/i.test(code) ? code.toUpperCase() : null;
  } catch {
    return null;
  }
}

// Merchant-issued warranty accept link, same style as the individual
// transfer link: carries only the temporary DHM-ISS code. The warranty
// snapshot lives in the shared transfers/{code} doc (published and
// confirmed before the link is shown), expires after 24 hours, and is
// consumed once by the consumer's accept OR reject decision.
export function buildIssuedAcceptUrl(code: string, base = getSiteBaseUrl()): string {
  return `${base}?i=${encodeURIComponent(code.trim().toUpperCase())}`;
}

export function parseIssuedCodeFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const code = (params.get('i') || '').trim();
    return /^DHM-ISS-[A-Z0-9-]+$/i.test(code) ? code.toUpperCase() : null;
  } catch {
    return null;
  }
}

/** Shared message text for a store-issued invoice link (24h, one use). */
export function issuedLinkMessage(
  store: string,
  product: string,
  acceptUrl: string,
  lang: 'ar' | 'en' = 'ar'
): string {
  return lang === 'ar'
    ? `فاتورة صادرة من ${store} عبر ضماني الذكي.\nالمنتج: ${product}\nافتح الرابط وسجّل دخولك بحسابك الفرد لقبول الفاتورة وحفظ الضمان أو رفضه:\n${acceptUrl}\nالرابط مؤقت صالح 24 ساعة ويُستخدم مرة واحدة.`
    : `An invoice issued by ${store} via Smart Dhamani.\nProduct: ${product}\nOpen the link and sign in with your individual account to accept the invoice and save the warranty, or reject it:\n${acceptUrl}\nThe link is temporary, valid for 24 hours, and can be used once.`;
}

/** WhatsApp message for a store-issued invoice link (24h, one use).
 *  With a customer phone (+9665…) it opens that customer's chat. */
export function buildWhatsAppIssuedUrl(
  store: string,
  product: string,
  acceptUrl: string,
  lang: 'ar' | 'en' = 'ar',
  customerPhone?: string
): string {
  const text = issuedLinkMessage(store, product, acceptUrl, lang);
  const digits = (customerPhone || '').replace(/\D/g, '');
  return digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** SMS to the customer with the same one-time 24h accept link. */
export function buildSmsIssuedUrl(
  store: string,
  product: string,
  acceptUrl: string,
  customerPhone: string,
  lang: 'ar' | 'en' = 'ar'
): string {
  const text = issuedLinkMessage(store, product, acceptUrl, lang);
  return `sms:${customerPhone}?&body=${encodeURIComponent(text)}`;
}

export function parseIssuedClaimFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const payload = (params.get('c') || '').trim();
    return payload.startsWith('DHM-CLAIM:') ? payload : null;
  } catch {
    return null;
  }
}

export function buildWhatsAppTransferUrl(product: string, acceptUrl: string, lang: 'ar' | 'en' = 'ar', usageText?: string): string {
  const usage = usageText?.trim() ? `\n${usageText.trim()}` : '';
  const text =
    lang === 'ar'
      ? `تم تحويل ضمان (${product}) إليك عبر ضماني الذكي.${usage}\nللقبول والحفظ:\n${acceptUrl}`
      : `A warranty (${product}) was transferred to you via Smart Dhamani.${usage}\nTo accept and save it:\n${acceptUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
