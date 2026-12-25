import { useMemo, useState } from 'react';
import { BadgeCheck, Calendar, Copy, Megaphone, Search, Tag } from 'lucide-react';
import type { MerchantOffer, OfferTypeKey } from '../types/warranty';
import { formatArabicDate, getTodayISODate } from '../utils/warrantyLogic';

interface OffersViewProps {
  offers: MerchantOffer[];
  consumerPhone?: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const OFFER_TYPE_LABELS: Record<OfferTypeKey, string> = {
  discount: 'خصم مباشر',
  extended_warranty: 'تمديد ضمان',
  maintenance: 'صيانة مخفضة',
  bundle: 'باقة توفير',
};

export function OffersView({ offers, consumerPhone, onNotify }: OffersViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<OfferTypeKey | 'all'>('all');
  const today = getTodayISODate();

  const visibleOffers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return offers
      .filter((o) => {
        if (o.status !== 'active') return false;
        if (o.validUntil && o.validUntil < today) return false;
        if (o.targetAudience === 'specific_phone') {
          if (!consumerPhone || o.targetPhone?.replace(/\s+/g, '') !== consumerPhone.replace(/\s+/g, '')) {
            return false;
          }
        }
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
  }, [offers, query, typeFilter, today, consumerPhone]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`تم نسخ كود الخصم: ${code}`);
    } catch {
      onNotify('تعذر النسخ التلقائي إلى الحافظة', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <section className="dhamani-card border border-[#dcebe2] bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-[#0f5132]">
                عروض المتاجر والشركات المعتمدة
              </h2>
              <p className="text-[12.5px] text-[#5d786a]">
                تمديد ضمان مجاني، خصومات صيانة، وعروض حصرية تصلك مباشرة من المتاجر الموثّقة.
              </p>
            </div>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالمتجر أو العرض..."
              className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pr-9 pl-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: 'الكل' },
            ...Object.entries(OFFER_TYPE_LABELS).map(([id, label]) => ({
              id: id as OfferTypeKey,
              label,
            })),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-[36px] rounded-xl px-3.5 text-[12.5px] font-bold transition-colors ${
                typeFilter === tab.id
                  ? 'bg-[#0f5132] text-white'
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
          <h3 className="text-[15px] font-bold text-[#0f5132]">لا توجد عروض متاحة حالياً</h3>
          <p className="mt-1 max-w-sm text-[13px] text-[#5d786a]">
            ستظهر هنا تلقائياً العروض الجديدة المرسلة من الشركات والمتاجر المعتمدة في ضماني الذكي.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleOffers.map((offer) => (
            <article
              key={offer.id}
              className="dhamani-card flex flex-col justify-between overflow-hidden border border-[#dcebe2] bg-white p-5 transition-all hover:border-[#b5d6c3]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#198754]">
                      <BadgeCheck className="h-4 w-4 shrink-0" />
                      <span className="truncate">{offer.merchantName}</span>
                    </p>
                    <span className="mt-1 inline-block rounded-full bg-[#edf6f0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#3f5c4d]">
                      {OFFER_TYPE_LABELS[offer.offerType]}
                      {offer.category ? ` · ${offer.category}` : ''}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-xl bg-[#0f5132] px-3 py-1.5 text-[13px] font-extrabold text-white">
                    {offer.discountValue}
                  </span>
                </div>

                {offer.targetAudience === 'specific_phone' && (
                  <p className="mt-2 inline-block rounded-lg bg-[#fff4e6] px-2 py-0.5 text-[11px] font-bold text-[#a5560e]">
                    عرض خاص مُرسل لرقمك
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
                    <Calendar className="h-3.5 w-3.5 text-[#198754]" />
                    <span>ساري حتى {formatArabicDate(offer.validUntil)}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(offer.promoCode)}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-dashed border-[#198754] bg-[#eef8f2] px-3.5 text-[#0f5132] transition-colors hover:bg-[#e1f3e8]"
                >
                  <span className="text-[12px] font-bold">انسخ كود العرض</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[13.5px] font-extrabold tracking-wider">
                    <span>{offer.promoCode}</span>
                    <Copy className="h-3.5 w-3.5 text-[#198754]" />
                  </span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
