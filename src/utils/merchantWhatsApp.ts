// «إرسال الضمان عبر واتساب» for an issued merchant warranty.
// Message carries only basic warranty facts — no consumer phone, serial,
// price, notes or claim codes. An accept link is included only when a real
// secure one already exists and is passed in; never invent one here.
export interface MerchantWarrantyShare {
  product: string;
  store: string;
  invoice: string;
  purchaseDate: string;
  expiryDate: string;
  statusLabel: string;
  isDemo?: boolean;
  acceptUrl?: string;
}

export function buildMerchantWarrantyWhatsAppText(
  share: MerchantWarrantyShare,
  lang: 'ar' | 'en' = 'ar'
): string {
  const acceptUrl = (share.acceptUrl || '').trim();
  const safeAcceptUrl = /^https:\/\//i.test(acceptUrl) ? acceptUrl : '';
  const lines =
    lang === 'ar'
      ? [
          share.isDemo
            ? 'ضمانك من «ضماني الذكي» (بيانات عينة تجريبية للتصميم):'
            : 'ضمانك من «ضماني الذكي»:',
          `المنتج: ${share.product}`,
          `المنشأة: ${share.store}`,
          `رقم الفاتورة: ${share.invoice}`,
          `تاريخ الشراء: ${share.purchaseDate}`,
          `ينتهي الضمان: ${share.expiryDate}`,
          `الحالة: ${share.statusLabel}`,
        ]
      : [
          share.isDemo
            ? 'Your warranty from Smart Dhamani (demo sample data for design):'
            : 'Your warranty from Smart Dhamani:',
          `Product: ${share.product}`,
          `Business: ${share.store}`,
          `Invoice: ${share.invoice}`,
          `Purchase date: ${share.purchaseDate}`,
          `Warranty ends: ${share.expiryDate}`,
          `Status: ${share.statusLabel}`,
        ];
  if (safeAcceptUrl) {
    lines.push(lang === 'ar' ? `للقبول والحفظ: ${safeAcceptUrl}` : `To accept and save: ${safeAcceptUrl}`);
  }
  return lines.join('\n');
}

export function buildMerchantWarrantyWhatsAppUrl(
  share: MerchantWarrantyShare,
  lang: 'ar' | 'en' = 'ar'
): string {
  return `https://wa.me/?text=${encodeURIComponent(
    buildMerchantWarrantyWhatsAppText(share, lang)
  )}`;
}
