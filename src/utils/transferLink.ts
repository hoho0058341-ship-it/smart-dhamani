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

export function buildWhatsAppTransferUrl(product: string, acceptUrl: string, lang: 'ar' | 'en' = 'ar'): string {
  const text =
    lang === 'ar'
      ? `تم تحويل ضمان (${product}) إليك عبر ضماني الذكي.\nللقبول والحفظ:\n${acceptUrl}`
      : `A warranty (${product}) was transferred to you via Smart Dhamani.\nTo accept and save it:\n${acceptUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
