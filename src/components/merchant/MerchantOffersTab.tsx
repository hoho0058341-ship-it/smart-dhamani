import { useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Calendar,
  Copy,
  Megaphone,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Send,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  MerchantOffer,
  OfferAudienceKey,
  OfferTypeKey,
  WarrantyCategory,
} from '../../types/warranty';
import { getTodayISODate, toISODateUTC } from '../../utils/warrantyLogic';
import { useLanguage } from '../../i18n';
import { OffersIcon } from '../AppIcons';

interface MerchantOffersTabProps {
  merchantName: string;
  merchantCR: string;
  offers: MerchantOffer[];
  prefillPhone?: string;
  onClearPrefillPhone?: () => void;
  onCreateOffer: (offer: Omit<MerchantOffer, 'id' | 'createdAt' | 'status'>) => void;
  onToggleOfferStatus: (offerId: string) => void;
  onDeleteOffer: (offerId: string) => void;
  onSwitchToConsumerOffers: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: WarrantyCategory[] = [
  'إلكترونيات',
  'أجهزة منزلية',
  'أثاث',
  'سيارات ومركبات',
  'أخرى',
];

function defaultValidUntilISO(): string {
  const now = new Date();
  return toISODateUTC(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 30)));
}

function generatePromoCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DHM-${suffix}`;
}

export function MerchantOffersTab({
  merchantName,
  merchantCR,
  offers,
  prefillPhone,
  onClearPrefillPhone,
  onCreateOffer,
  onToggleOfferStatus,
  onDeleteOffer,
  onSwitchToConsumerOffers,
  onNotify,
}: MerchantOffersTabProps) {
  const { lang, formatDate, formatCategory } = useLanguage();
  const isEn = lang === 'en';

  const offerTypeLabels: Record<OfferTypeKey, string> = {
    discount: isEn ? 'Direct Discount' : 'خصم مباشر',
    extended_warranty: isEn ? 'Extended Warranty' : 'تمديد ضمان',
    maintenance: isEn ? 'Free / Discounted Service' : 'صيانة مجانية / مخفضة',
    bundle: isEn ? 'Value Bundle' : 'باقة توفير',
  };

  const audienceLabels: Record<OfferAudienceKey, string> = {
    all: isEn ? 'All Customers' : 'جميع العملاء',
    expiring_soon: isEn ? 'Expiring Soon Customers' : 'العملاء القريب انتهاء ضمانهم',
    specific_phone: isEn ? 'Specific Mobile Number' : 'عميل محدد برقم الجوال',
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [offerType, setOfferType] = useState<OfferTypeKey>('discount');
  const [discountValue, setDiscountValue] = useState('20%');
  const [promoCode, setPromoCode] = useState(() => generatePromoCode());
  const [targetAudience, setTargetAudience] = useState<OfferAudienceKey>('all');
  const [targetPhone, setTargetPhone] = useState('');
  const [category, setCategory] = useState<WarrantyCategory>('إلكترونيات');
  const [validUntil, setValidUntil] = useState(defaultValidUntilISO);
  const [error, setError] = useState('');

  useEffect(() => {
    if (prefillPhone) {
      setTargetAudience('specific_phone');
      setTargetPhone(prefillPhone);
      onClearPrefillPhone?.();
    }
  }, [prefillPhone, onClearPrefillPhone]);

  const activeOffersCount = offers.filter((o) => o.status === 'active').length;
  const pausedOffersCount = offers.filter((o) => o.status === 'paused').length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError(isEn ? 'Please enter an offer title.' : 'يرجى إدخال عنوان العرض.');
      return;
    }
    if (!description.trim()) {
      setError(isEn ? 'Please enter a short description.' : 'يرجى كتابة وصف مختصر للعرض.');
      return;
    }
    if (targetAudience === 'specific_phone' && !targetPhone.trim()) {
      setError(
        isEn ? 'Please enter the target customer mobile number.' : 'يرجى إدخال رقم جوال العميل المستهدف.'
      );
      return;
    }

    onCreateOffer({
      merchantName,
      merchantCR,
      title: title.trim(),
      description: description.trim(),
      offerType,
      discountValue: discountValue.trim() || (isEn ? 'Special Offer' : 'عرض خاص'),
      promoCode: promoCode.trim().toUpperCase() || generatePromoCode(),
      targetAudience,
      targetPhone: targetAudience === 'specific_phone' ? targetPhone.trim() : undefined,
      category,
      validUntil: validUntil || defaultValidUntilISO(),
    });

    setTitle('');
    setDescription('');
    setPromoCode(generatePromoCode());
    setTargetPhone('');
    if (targetAudience === 'specific_phone') setTargetAudience('all');
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(isEn ? `Promo code copied: ${code}` : `تم نسخ كود الخصم: ${code}`);
    } catch {
      onNotify(isEn ? 'Could not copy automatically' : 'تعذر النسخ التلقائي', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Mini KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="dhamani-card border border-[#dcebe2] bg-white p-4 text-center">
          <p className="text-[12px] font-medium text-[#5d786a]">
            {isEn ? 'Total Offers' : 'إجمالي العروض'}
          </p>
          <p className="mt-1 font-mono text-[24px] font-extrabold text-[#0f5132] tabular-nums">
            {offers.length}
          </p>
        </div>
        <div className="dhamani-card border border-[#dcebe2] bg-white p-4 text-center">
          <p className="text-[12px] font-medium text-[#5d786a]">
            {isEn ? 'Active Offers' : 'عروض نشطة'}
          </p>
          <p className="mt-1 font-mono text-[24px] font-extrabold text-[#198754] tabular-nums">
            {activeOffersCount}
          </p>
        </div>
        <div className="dhamani-card border border-[#dcebe2] bg-white p-4 text-center">
          <p className="text-[12px] font-medium text-[#5d786a]">
            {isEn ? 'Paused' : 'موقوفة مؤقتاً'}
          </p>
          <p className="mt-1 font-mono text-[24px] font-extrabold text-[#c96f18] tabular-nums">
            {pausedOffersCount}
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.08fr_0.92fr]">
        {/* Compose & Send Offer */}
        <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
                <OffersIcon className="h-11 w-11" />
              </span>
              <div>
                <h2 className="text-[17px] font-extrabold text-[#0f5132]">
                  {isEn ? 'Create & Send Customer Offer' : 'إنشاء وإرسال عرض للعملاء'}
                </h2>
                <p className="text-[12px] text-[#5d786a]">
                  {isEn
                    ? 'Published to registered customers; it appears in Store Offers when they open the app or refresh.'
                    : 'يُنشر العرض للعملاء المسجلين ويظهر في «عروض المتاجر» عند فتحهم التطبيق أو التحديث.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSwitchToConsumerOffers}
              className="rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-1.5 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              {isEn ? 'Preview as Consumer' : 'معاينة عند المستهلك'}
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-medium text-[#b42318]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="offer-title" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Offer Title' : 'عنوان العرض'}
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., 20% off extended warranty on home appliances'
                    : 'مثال: خصم 20% على تمديد ضمان الأجهزة المنزلية'
                }
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="offer-type" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                  {isEn ? 'Offer Type' : 'نوع العرض'}
                </label>
                <select
                  id="offer-type"
                  value={offerType}
                  onChange={(e) => setOfferType(e.target.value as OfferTypeKey)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                >
                  {(Object.keys(offerTypeLabels) as OfferTypeKey[]).map((k) => (
                    <option key={k} value={k}>
                      {offerTypeLabels[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="offer-value" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                  {isEn ? 'Discount / Perk Value' : 'قيمة الخصم / الميزة'}
                </label>
                <input
                  id="offer-value"
                  type="text"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={isEn ? 'e.g., 20% or +1 Year' : 'مثال: 20% أو سنة إضافية'}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="offer-code" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                  {isEn ? 'Promo Code' : 'كود الخصم'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="offer-code"
                    type="text"
                    dir="ltr"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 font-mono text-[13.5px] font-bold tracking-wider uppercase outline-none focus:border-[#198754] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPromoCode(generatePromoCode())}
                    aria-label={isEn ? 'Generate new code' : 'توليد كود جديد'}
                    className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-xl border border-[#c2dccd] bg-white text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="offer-valid" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                  {isEn ? 'Valid Until' : 'ساري حتى تاريخ'}
                </label>
                <input
                  id="offer-valid"
                  type="date" lang="en"
                  min={getTodayISODate()}
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="offer-audience"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Users className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'Target Audience' : 'الجمهور المستهدف'}</span>
                </label>
                <select
                  id="offer-audience"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as OfferAudienceKey)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
                >
                  {(Object.keys(audienceLabels) as OfferAudienceKey[]).map((k) => (
                    <option key={k} value={k}>
                      {audienceLabels[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="offer-cat" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                  {isEn ? 'Included Category' : 'التصنيف المشمول'}
                </label>
                <select
                  id="offer-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WarrantyCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategory(cat)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {targetAudience === 'specific_phone' && (
              <div>
                <label
                  htmlFor="offer-phone"
                  className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]"
                >
                  {isEn ? 'Target Customer Mobile' : 'رقم جوال العميل المستهدف'}
                </label>
                <input
                  id="offer-phone"
                  type="tel"
                  dir="ltr"
                  value={targetPhone}
                  onChange={(e) => setTargetPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label htmlFor="offer-desc" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Offer Details & Terms' : 'تفاصيل العرض وشروطه'}
              </label>
              <textarea
                id="offer-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isEn
                    ? 'Describe the offer benefits and how to redeem in your branches...'
                    : 'اكتب مزايا العرض وطريقة الاستفادة منه في فروعكم...'
                }
                className="w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
              />
            </div>

            {/* Live Preview Card */}
            <div className="rounded-2xl border border-dashed border-[#a6cfb7] bg-[#f2faf5] p-3.5">
              <p className="mb-2 text-[11px] font-bold text-[#3f5c4d]">
                {isEn ? 'Customer Preview' : 'معاينة العرض لدى العميل'}
              </p>
              <div className="rounded-xl border border-[#dcebe2] bg-white p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1 text-[11.5px] font-bold text-[#198754]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      <span>{merchantName}</span>
                    </p>
                    <h4 className="mt-0.5 text-[14px] font-extrabold text-[#0f2e20]">
                      {title.trim() || (isEn ? 'Your offer title appears here' : 'عنوان عرضك يظهر هنا')}
                    </h4>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#0f5132] px-2.5 py-1 text-[11px] font-bold text-white">
                    {discountValue.trim() || (isEn ? 'Offer' : 'خصم')}
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] text-[#5d786a]">
                  {description.trim() ||
                    (isEn
                      ? 'Offer details and terms customers will see...'
                      : 'تفاصيل وشروط العرض التي سيقرؤها العميل...')}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0b3d26]"
            >
              <Send className="h-4.5 w-4.5" />
              <span>{isEn ? 'Publish & Send Offer' : 'إرسال ونشر العرض الآن'}</span>
            </button>
          </form>
        </section>

        {/* Sent Offers List */}
        <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
          <h2 className="mb-1 text-[17px] font-extrabold text-[#0f5132]">
            {isEn ? 'Offers & Campaigns History' : 'سجل العروض والحملات'}
          </h2>
          <p className="mb-4 text-[12px] text-[#5d786a]">
            {isEn
              ? 'Activate or pause offers sent to your customers at any time.'
              : 'تحكم في تفعيل أو إيقاف العروض المرسلة لعملائك في أي وقت.'}
          </p>

          {offers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] px-4 py-12 text-center">
              <OffersIcon className="mx-auto mb-2.5 h-14 w-14" />
              <p className="text-[14px] font-bold text-[#0f5132]">
                {isEn ? 'No offers sent yet' : 'لا توجد عروض مرسلة بعد'}
              </p>
              <p className="mt-1 text-[12px] text-[#5d786a]">
                {isEn
                  ? 'Use the form to launch your first promotional campaign.'
                  : 'استخدم النموذج المقابل لإنشاء أول حملة عروض ترويجية لعملائك.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => (
                <article
                  key={offer.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    offer.status === 'active'
                      ? 'border-[#dcebe2] bg-[#fbfefd]'
                      : 'border-[#e8e3d9] bg-[#faf9f6] opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            offer.status === 'active'
                              ? 'bg-[#e8f5ee] text-[#146c43]'
                              : 'bg-[#fff4e6] text-[#a5560e]'
                          }`}
                        >
                          {offer.status === 'active'
                            ? isEn
                              ? 'Active'
                              : 'نشط'
                            : isEn
                              ? 'Paused'
                              : 'موقوف'}
                        </span>
                        <span className="rounded-full bg-[#edf3ef] px-2 py-0.5 text-[10.5px] font-bold text-[#3f5c4d]">
                          {offerTypeLabels[offer.offerType]}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-[14.5px] font-extrabold text-[#0f2e20]">
                        {offer.title}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-xl bg-[#0f5132] px-2.5 py-1 text-[12px] font-bold text-white">
                      {offer.discountValue}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5d786a]">
                    {offer.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-[#4c695a]">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(offer.promoCode)}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#198754]/50 bg-[#e8f5ee] px-2.5 py-1 font-mono font-bold text-[#0f5132]"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{offer.promoCode}</span>
                    </button>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[#198754]" />
                      <span>
                        {audienceLabels[offer.targetAudience]}
                        {offer.targetPhone ? ` (${offer.targetPhone})` : ''}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#198754]" />
                      <span>
                        {isEn ? 'Until' : 'حتى'} {formatDate(offer.validUntil)}
                      </span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#e8f2ec] pt-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleOfferStatus(offer.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dcebe2] bg-white px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                    >
                      {offer.status === 'active' ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5 text-[#c96f18]" />
                          <span>{isEn ? 'Pause' : 'إيقاف مؤقت'}</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5 text-[#198754]" />
                          <span>{isEn ? 'Resume' : 'إعادة التفعيل'}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOffer(offer.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#f5c2c2] bg-white px-3 text-[12.5px] font-bold text-[#c84b4b] hover:bg-[#fceeee]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Delete' : 'حذف'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
