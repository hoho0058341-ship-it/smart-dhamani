import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Copy,
  Megaphone,
  QrCode,
  Search,
  Tag,
  X,
} from 'lucide-react';
import type { MerchantOffer, OfferRedemption, OfferTypeKey } from '../types/warranty';
import { coerceStoredDate, getTodayISODate } from '../utils/warrantyLogic';
import { buildOfferRedemptionPayload, isOfferVisibleTo } from '../utils/offers';
import { fetchOfferRedemption } from '../services/cloudSync';
import { useLanguage } from '../i18n';

interface OffersViewProps {
  offers: MerchantOffer[];
  consumerPhone?: string;
  consumerId?: string;
  /** Redeemed offers keyed by offerId («تم الاستخدام» card state). */
  redemptions?: Record<string, OfferRedemption>;
  onRedemptionFound?: (redemption: OfferRedemption) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const OFFER_TYPE_KEYS: OfferTypeKey[] = ['discount', 'extended_warranty', 'maintenance', 'bundle'];

export function OffersView({
  offers,
  consumerPhone,
  consumerId,
  redemptions = {},
  onRedemptionFound,
  onNotify,
}: OffersViewProps) {
  const { t, lang, formatDate, formatOfferType } = useLanguage();
  const isEn = lang === 'en';
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<OfferTypeKey | 'all'>('all');
  const [redeemOffer, setRedeemOffer] = useState<MerchantOffer | null>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [qrTick, setQrTick] = useState(0);
  const today = getTodayISODate();

  // Dynamic QR: a fresh timestamped payload on open and every minute.
  useEffect(() => {
    if (!redeemOffer || !consumerId) {
      setQrUrl('');
      return;
    }
    let active = true;
    const payload = buildOfferRedemptionPayload(redeemOffer, consumerId);
    QRCode.toDataURL(payload, {
      width: 260,
      margin: 2,
      color: { dark: '#0f4c2c', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    const timer = window.setInterval(() => setQrTick((v) => v + 1), 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [redeemOffer, consumerId, qrTick]);

  // While the barcode is shown, watch for the merchant's confirmation
  // so the card flips to «تم الاستخدام» without leaving the screen.
  useEffect(() => {
    if (!redeemOffer || !consumerId || redemptions[redeemOffer.id]) return;
    let active = true;
    const check = async () => {
      const found = await fetchOfferRedemption(redeemOffer.id, consumerId).catch(
        () => null
      );
      if (active && found) {
        onRedemptionFound?.(found);
        onNotify(
          isEn
            ? 'Offer redeemed successfully. Enjoy your discount!'
            : 'تم استخدام العرض بنجاح، بالعافية عليك الخصم!'
        );
      }
    };
    const timer = window.setInterval(() => void check(), 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [redeemOffer, consumerId, redemptions, onRedemptionFound, onNotify, isEn]);

  const formatRedeemedAt = (iso: unknown) => {
    const date = coerceStoredDate(iso);
    if (!date) return '—';
    return new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-SA-u-nu-latn', {
      timeZone: 'Asia/Riyadh',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  };

  const visibleOffers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return offers
      .filter((o) => {
        // A redeemed offer stays visible as «تم الاستخدام» even after
        // it expires or the store pauses it.
        if (redemptions[o.id]) {
          if (
            o.targetAudience === 'specific_phone' &&
            !isOfferVisibleTo({ ...o, status: 'active', validUntil: '9999-12-31' }, consumerPhone, today)
          ) {
            return false;
          }
        } else if (!isOfferVisibleTo(o, consumerPhone, today)) return false;
        if (typeFilter !== 'all' && o.offerType !== typeFilter) return false;
        if (!q) return true;
        return (
          o.title.toLowerCase().includes(q) ||
          o.description.toLowerCase().includes(q) ||
          o.merchantName.toLowerCase().includes(q) ||
          o.promoCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [offers, query, typeFilter, today, consumerPhone, redemptions]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(isEn ? `Promo code copied: ${code}` : `تم نسخ كود الخصم: ${code}`);
    } catch {
      onNotify(isEn ? 'Could not copy automatically' : 'تعذر النسخ التلقائي إلى الحافظة', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <section className="dhamani-card border border-[#dcebe2] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#1b6b3e]">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-[#0f4c2c]">{t.offers.title}</h2>
              <p className="text-[12.5px] text-[#5d786a]">{t.offers.subtitle}</p>
            </div>
          </div>

          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search store or offer...' : 'ابحث بالمتجر أو العرض...'}
              className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] ps-9 pe-3 text-[13px] outline-none focus:border-[#1b6b3e] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: isEn ? 'All' : 'الكل' },
            ...OFFER_TYPE_KEYS.map((id) => ({
              id,
              label: formatOfferType(id),
            })),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-[36px] rounded-xl px-3.5 text-[12.5px] font-bold transition-colors ${
                typeFilter === tab.id
                  ? 'bg-[#0f4c2c] text-white'
                  : 'bg-[#e8f5ee] text-[#3f5c4d] hover:bg-[#d8ece1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {visibleOffers.length === 0 ? (
        <section className="dhamani-card flex flex-col items-center justify-center border border-[#dcebe2] bg-white px-6 py-16 text-center">
          <Tag className="mb-3 h-10 w-10 text-[#8aa998]" />
          <h3 className="text-[15px] font-bold text-[#0f4c2c]">{t.offers.empty}</h3>
          <p className="mt-1 max-w-sm text-[13px] text-[#5d786a]">
            {isEn
              ? 'Offers from verified stores will automatically appear here.'
              : 'ستظهر هنا تلقائياً العروض الجديدة المرسلة من الشركات والمتاجر المعتمدة في ضماني الذكي.'}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleOffers.map((offer) => {
            const redemption = redemptions[offer.id];
            const used = Boolean(redemption);
            return (
            <article
              key={offer.id}
              className={`dhamani-card flex flex-col justify-between overflow-hidden border p-5 transition-all ${
                used
                  ? 'border-[#d8d8d8] bg-[#f4f4f4] opacity-80'
                  : 'border-[#dcebe2] bg-white hover:border-[#b5d6c3]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#1b6b3e]">
                      <BadgeCheck className="h-4 w-4 shrink-0" />
                      <span className="truncate">{offer.merchantName}</span>
                    </p>
                    <span className="mt-1 inline-block rounded-full bg-[#edf6f0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#3f5c4d]">
                      {formatOfferType(offer.offerType)}
                      {offer.category ? ` · ${offer.category}` : ''}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-xl bg-[#0f4c2c] px-3 py-1.5 text-[13px] font-extrabold text-white">
                    {offer.discountValue}
                  </span>
                </div>

                {offer.targetAudience === 'specific_phone' && (
                  <p className="mt-2 inline-block rounded-lg bg-[#fff4e6] px-2 py-0.5 text-[11px] font-bold text-[#a5560e]">
                    {isEn ? 'Exclusive offer for your number' : 'عرض خاص مُرسل لرقمك'}
                  </p>
                )}

                <h3 className="mt-3 text-[15.5px] font-extrabold text-[#0f2e20]">{offer.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#5d786a]">
                  {offer.description}
                </p>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-[#e8f2ec] pt-3.5">
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#5d786a]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#1b6b3e]" />
                    <span>
                      {t.offers.validUntil} {formatDate(offer.validUntil)}
                    </span>
                  </span>
                </div>

                {used && redemption && (
                  <p className="flex items-center gap-1.5 rounded-xl bg-[#e8f5ee] px-3 py-2 text-[12px] font-bold text-[#155a34]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {isEn ? 'Redeemed' : 'تم الاستخدام'} ·{' '}
                      {formatRedeemedAt(redemption.redeemedAt)}
                    </span>
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy(offer.promoCode)}
                    className="soft-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-[#d4a63a] bg-gradient-to-br from-[#fdf6e0] to-[#eef8f2] px-2 text-[#0f4c2c]"
                  >
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-bold">
                      <Copy className="h-3.5 w-3.5 text-[#1b6b3e]" />
                      {t.offers.copyCode}
                    </span>
                    <span className="font-mono text-[13px] font-extrabold tracking-wider">
                      {offer.promoCode}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={used}
                    onClick={() => {
                      if (!offer.merchantUid) {
                        onNotify(
                          isEn
                            ? 'This offer is not published by a store yet.'
                            : 'هذا العرض غير منشور من متجر بعد.',
                          'error'
                        );
                        return;
                      }
                      if (!consumerId) {
                        onNotify(
                          isEn
                            ? 'Sign in with your account to redeem this offer.'
                            : 'سجّل دخولك بحسابك لاستخدام هذا العرض.',
                          'error'
                        );
                        return;
                      }
                      setRedeemOffer(offer);
                    }}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[12px] font-extrabold transition-colors ${
                      used
                        ? 'cursor-not-allowed bg-[#d8d8d8] text-[#777]'
                        : 'bg-[#0f4c2c] text-white hover:bg-[#0a3820]'
                    }`}
                  >
                    <QrCode className="h-4.5 w-4.5" />
                    <span>
                      {used
                        ? isEn
                          ? 'Redeemed'
                          : 'تم الاستخدام'
                        : isEn
                          ? 'Redeem / Show Barcode'
                          : 'استخدام العرض / عرض الباركود'}
                    </span>
                  </button>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}

      {redeemOffer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Redeem offer barcode' : 'باركود استخدام العرض'}
          onClick={() => setRedeemOffer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#062215]/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in max-h-[92dvh] w-full max-w-[400px] overflow-y-auto rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
              <div className="min-w-0">
                <h3 className="truncate text-[15.5px] font-extrabold">{redeemOffer.title}</h3>
                <p className="text-[11.5px] text-[#bfe3d0]">
                  {redeemOffer.merchantName} · {redeemOffer.discountValue}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRedeemOffer(null)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-center">
              {redemptions[redeemOffer.id] ? (
                <div className="space-y-2 py-4">
                  <CheckCircle2 className="mx-auto h-14 w-14 text-[#1b6b3e]" />
                  <p className="text-[16px] font-extrabold text-[#0f4c2c]">
                    {isEn ? 'Redeemed successfully' : 'تم الاستخدام بنجاح'}
                  </p>
                  <p className="text-[12.5px] text-[#5d786a]">
                    {formatRedeemedAt(redemptions[redeemOffer.id].redeemedAt)}
                  </p>
                </div>
              ) : (
                <>
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt={isEn ? 'Offer redemption barcode' : 'باركود استخدام العرض'}
                      className="mx-auto h-[240px] w-[240px] rounded-2xl border border-[#dcebe2]"
                    />
                  ) : (
                    <div className="mx-auto grid h-[240px] w-[240px] place-items-center rounded-2xl border border-[#dcebe2] bg-[#f7fbf8]">
                      <QrCode className="h-10 w-10 animate-pulse text-[#1b6b3e]" />
                    </div>
                  )}
                  <p className="font-mono text-[20px] font-extrabold tracking-widest text-[#0f4c2c]">
                    {redeemOffer.promoCode}
                  </p>
                  <p className="text-[12.5px] text-[#5d786a]">
                    {t.offers.validUntil} {formatDate(redeemOffer.validUntil)}
                  </p>
                  <p className="rounded-xl bg-[#e8f5ee] px-3 py-2.5 text-[13px] font-bold text-[#0f4c2c]">
                    {isEn
                      ? 'Show this barcode to the cashier to apply the discount once.'
                      : 'أظهر هذا الباركود للكاشير لتطبيق الخصم لمرة واحدة'}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
