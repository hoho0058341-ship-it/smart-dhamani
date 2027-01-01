import { useMemo, useState } from 'react';
import {
  ChevronDown,
  PhoneCall,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { MinistryReportContext, UserProfile, Warranty } from '../types/warranty';
import { useLanguage } from '../i18n';

interface ConsumerRightsViewProps {
  warranties: Warranty[];
  profile: UserProfile;
  onOpenMinistryReport: (context: MinistryReportContext) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

interface RightCardItem {
  id: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  icon: typeof RefreshCw;
  pointsAr: string[];
  pointsEn: string[];
}

const CONSUMER_RIGHTS: RightCardItem[] = [
  {
    id: 'return-7',
    titleAr: 'سياسة الاستبدال والاسترجاع (7 أيام)',
    titleEn: 'Exchange & Return Policy (7 Days)',
    summaryAr: 'حقك النظامي في إرجاع السلعة أو استبدالها خلال المهلة المحددة من تاريخ الشراء.',
    summaryEn: 'Your statutory right to return or exchange goods within the legal window.',
    icon: RefreshCw,
    pointsAr: [
      'يحق للمستهلك استرجاع أو استبدال السلعة المعيبة أو غير المطابقة للمواصفات فوراً أو استرداد كامل قيمتها.',
      'يُتيح لك النظام متابعة مهلة 7 أيام عبر تفعيل خيار «تذكير مدة الاستبدال والاسترجاع».',
      'لا يحق للمتجر تعليق عبارة «البضاعة المباعة لا ترد ولا تستبدل» لأنها تخالف نظام وزارة التجارة.',
    ],
    pointsEn: [
      'Consumers may immediately return/exchange defective or non-conforming goods for a full refund.',
      'Track your 7-day window easily using the return reminder toggle on every warranty.',
      'Stores cannot post "No returns or exchanges" notices — this violates Ministry of Commerce rules.',
    ],
  },
  {
    id: 'maintenance',
    titleAr: 'حقوقك أثناء الصيانة والإصلاح',
    titleEn: 'Rights During Repair & Maintenance',
    summaryAr: 'المدة النظامية للإصلاح، توفير جهاز بديل عند التأخر، وحق الاستبدال عند تكرار العطل.',
    summaryEn: 'Maximum repair time, loaner devices, and replacement rights for recurring defects.',
    icon: Wrench,
    pointsAr: [
      'يلتزم الوكيل أو مركز الصيانة بإنهاء الإصلاح خلال 15 يوماً كحد أقصى للعيوب المشمولة بالضمان.',
      'يحق لك الحصول على منتج بديل مؤقت أو تعويض مالي يومي عند تأخر الصيانة عن المدة النظامية.',
      'إذا تكرر نفس العطل أكثر من مرتين، يحق لك نظاماً المطالبة باستبدال الجهاز أو استرداد كامل المبلغ.',
    ],
    pointsEn: [
      'Authorized service centers must finish warranty repairs within 15 days maximum.',
      'You are entitled to a temporary replacement or daily compensation if repair is delayed.',
      'If the same defect recurs more than twice, you may demand a replacement or full refund.',
    ],
  },
  {
    id: 'warranty-terms',
    titleAr: 'شروط الضمان الأساسية',
    titleEn: 'Core Warranty Terms',
    summaryAr: 'الفاتورة والرقم التسلسلي تغني عن الكرتون الأصلي، وما يشمله الضمان النظامي.',
    summaryEn: 'Invoice & serial number replace the original box; minimum statutory coverage.',
    icon: ShieldCheck,
    pointsAr: [
      'المدة النظامية للضمان على الأجهزة الكهربائية والإلكترونية الجديدة في المملكة لا تقل عن سنتين.',
      'لا يحق للمتجر أو الوكيل رفض الضمان بسبب ضياع الكرتون الأصلي؛ الفاتورة أو الرقم التسلسلي (Serial/IMEI) تكفي.',
      'عند صيانة المنتج، تُضاف مدة التوقف خارج يد المستهلك إلى مدة الضمان الأساسية.',
    ],
    pointsEn: [
      'Minimum statutory warranty on new electronics & appliances in Saudi Arabia is 2 years.',
      'Agents cannot reject warranty claims just because the original box is missing.',
      'Time spent in repair is added to the end of your warranty duration.',
    ],
  },
  {
    id: 'spare-parts',
    titleAr: 'توفير قطع الغيار ومكافحة الفواتير الوهمية',
    titleEn: 'Spare Parts & Anti-Fraud Protection',
    summaryAr: 'التزامات الوكيل بقطع الغيار والتحقق من الرقم الضريبي عبر باركود ZATCA.',
    summaryEn: 'Spare part obligations and verifying 15-digit VAT numbers via ZATCA QR.',
    icon: Scale,
    pointsAr: [
      'يلتزم الوكيل بتوفير قطع الغيار ذات الطلب المستمر بشكل دائم، والقطع النادرة خلال 14 يوماً.',
      'تحقق دائماً من وجود الرقم الضريبي المكون من 15 رقماً وتطابق ضريبة 15% عند مسح الفاتورة.',
      'في حال رصد فاتورة مشتبه بها أو مكررة، استخدم زر «إبلاغ وزارة التجارة» لتوليد بلاغ موثق فوراً.',
    ],
    pointsEn: [
      'Agents must keep common spare parts available and deliver rare parts within 14 days.',
      'Always verify the 15-digit VAT number and 15% tax calculation via ZATCA QR scan.',
      'For suspicious or duplicate invoices, click "Report to Ministry of Commerce" immediately.',
    ],
  },
];

export function ConsumerRightsView({
  warranties,
  onOpenMinistryReport,
}: ConsumerRightsViewProps) {
  const { t, lang } = useLanguage();
  const [query, setQuery] = useState('');
  // All accordion items closed by default on entry (Hassan's rule for
  // collapsible cards); searching still force-opens matches below.
  const [openId, setOpenId] = useState<string>('');
  const [selectedWarrantyId, setSelectedWarrantyId] = useState<string>(warranties[0]?.id ?? '');

  const filteredRights = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONSUMER_RIGHTS;
    return CONSUMER_RIGHTS.filter((item) => {
      const text = `${item.titleAr} ${item.titleEn} ${item.summaryAr} ${item.summaryEn} ${item.pointsAr.join(' ')} ${item.pointsEn.join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }, [query]);

  const selectedWarranty = useMemo(
    () => warranties.find((w) => w.id === selectedWarrantyId),
    [warranties, selectedWarrantyId]
  );

  const handleOpenReport = () => {
    if (selectedWarranty) {
      onOpenMinistryReport({
        store: selectedWarranty.store,
        product: selectedWarranty.product,
        vatNumber: selectedWarranty.vatNumber,
        invoice: selectedWarranty.invoice,
        serialNumber: selectedWarranty.serialNumber,
        purchaseDate: selectedWarranty.purchase,
        violationType:
          selectedWarranty.verificationStatus === 'warning'
            ? 'suspicious_invoice'
            : 'warranty_refusal',
      });
    } else {
      onOpenMinistryReport({
        store: '',
        violationType: 'warranty_refusal',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-[19px] font-bold text-[#0f4c2c]">{t.rights.title}</h2>
            <p className="mt-1 text-[13px] text-[#3f5c4d]">{t.rights.subtitle}</p>
          </div>
          <div className="relative w-full min-w-0 md:w-[290px]">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.search}
              className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 ps-10 text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
            />
          </div>
        </div>
      </section>

      {/* Accordion Cards */}
      <section className="space-y-3">
        {filteredRights.map((item) => {
          const Icon = item.icon;
          const isOpen = openId === item.id || query.trim() !== '';
          const title = lang === 'ar' ? item.titleAr : item.titleEn;
          const summary = lang === 'ar' ? item.summaryAr : item.summaryEn;
          const points = lang === 'ar' ? item.pointsAr : item.pointsEn;
          return (
            <div
              key={item.id}
              className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-xs"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? '' : item.id)}
                className="flex min-h-[60px] w-full items-center justify-between gap-2.5 px-3.5 py-3.5 min-[431px]:min-h-[68px] min-[431px]:gap-4 min-[431px]:px-5 min-[431px]:py-4 text-start transition-colors hover:bg-[#f7fbf8]"
              >
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#1b6b3e]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0f4c2c]">{title}</h3>
                    <p className="mt-0.5 text-[12px] text-[#5d786a]">{summary}</p>
                  </div>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[#5d786a] transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#1b6b3e]' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-[#e8f2ec] bg-[#fafdfb] px-5 py-4">
                  <ul className="space-y-2.5 text-[13px] leading-relaxed text-[#0f2e20]">
                    {points.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1b6b3e]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Verified Ministry of Commerce Report Card */}
      <section className="rounded-2xl border border-[#f2c6c6] bg-[#fffafa] p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3 border-b border-[#f2d0d0] pb-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#fceeee] text-[#c84b4b]">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-bold text-[#0f4c2c]">{t.rights.reportSectionTitle}</h2>
            <p className="mt-0.5 text-[12px] text-[#5d786a]">{t.rights.reportSectionDesc}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-[12.5px] font-bold text-[#0f4c2c]">
              {t.rights.selectWarrantyLabel}
            </label>
            <select
              value={selectedWarrantyId}
              onChange={(e) => setSelectedWarrantyId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-white px-3 text-[13px] text-[#0f2e20]"
            >
              <option value="">{t.rights.noWarrantySelected}</option>
              {warranties.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.product} — {w.store} ({w.invoice || '—'})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleOpenReport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#c84b4b] px-5 text-sm font-bold text-white transition hover:bg-[#a93b3b]"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>{t.ministry.button}</span>
          </button>

          <a
            href="tel:1900"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-sm font-bold text-[#0f4c2c] transition hover:bg-[#e8f5ee]"
          >
            <PhoneCall className="h-4 w-4 text-[#1b6b3e]" />
            <span>1900</span>
          </a>
        </div>
      </section>
    </div>
  );
}
