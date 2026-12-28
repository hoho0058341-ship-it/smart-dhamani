// WhatsApp + QR transfer link, adapted from Hassan's supplied snippet.
// The link carries only the existing DHM-TR code; claiming still goes
// through transfers/{code} with its one-time rules. No new collection
// and no direct ownership change.
export const TRANSFER_ACCEPT_BASE =
  'https://hoho0058341-ship-it.github.io/smart-dhamani/';

export function buildTransferAcceptUrl(code: string, base = TRANSFER_ACCEPT_BASE): string {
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
export function buildIssuedAcceptUrl(code: string, base = TRANSFER_ACCEPT_BASE): string {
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

/** WhatsApp message for a store-issued invoice link (24h, one use). */
export function buildWhatsAppIssuedUrl(
  store: string,
  product: string,
  acceptUrl: string,
  lang: 'ar' | 'en' = 'ar'
): string {
  const text =
    lang === 'ar'
      ? `فاتورة صادرة من ${store} عبر ضماني الذكي.\nالمنتج: ${product}\nافتح الرابط وسجّل دخولك بحسابك الفرد لقبول الفاتورة وحفظ الضمان أو رفضه:\n${acceptUrl}\nالرابط مؤقت صالح 24 ساعة ويُستخدم مرة واحدة.`
      : `An invoice issued by ${store} via Smart Dhamani.\nProduct: ${product}\nOpen the link and sign in with your individual account to accept the invoice and save the warranty, or reject it:\n${acceptUrl}\nThe link is temporary, valid for 24 hours, and can be used once.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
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

export function buildWhatsAppTransferUrl(product: string, acceptUrl: string, lang: 'ar' | 'en' = 'ar'): string {
  const text =
    lang === 'ar'
      ? `تم تحويل ضمان (${product}) إليك عبر ضماني الذكي.\nللقبول والحفظ:\n${acceptUrl}`
      : `A warranty (${product}) was transferred to you via Smart Dhamani.\nTo accept and save it:\n${acceptUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
