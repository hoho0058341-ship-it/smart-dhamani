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
  if (safeAcceptUrl && !share.isDemo) {
    lines.push(
      lang === 'ar'
        ? `للقبول والحفظ في حسابك: افتح الرابط وسجّل دخولك بحسابك الفرد ثم اقبل الفاتورة (رابط مؤقت صالح 24 ساعة ويُستخدم مرة واحدة): ${safeAcceptUrl}`
        : `To accept and save in your account: open the link, sign in with your individual account, then accept the invoice (temporary link, valid 24 hours, one use): ${safeAcceptUrl}`
    );
  } else if (share.isDemo) {
    // Demo sample data must never produce a real accept link that could
    // land in a customer's account; the accept link works only from a
    // real business account.
    lines.push(
      lang === 'ar'
        ? 'رابط القبول والحفظ يعمل من حساب المنشأة الحقيقي فقط، ولا يُنشأ من الحساب التجريبي.'
        : 'The accept-and-save link works only from a real business account and is not created from the demo account.'
    );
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
