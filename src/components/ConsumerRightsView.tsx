import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  FileWarning,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { UserProfile, Warranty } from '../types/warranty';
import { formatArabicDate } from '../utils/warrantyLogic';
import { generateMinistryComplaintText } from '../utils/zatcaDecoder';
import { MinistryActionButtons } from './MinistryActionButtons';

interface ConsumerRightsViewProps {
  warranties: Warranty[];
  profile: UserProfile;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

interface RightCardItem {
  id: string;
  title: string;
  summary: string;
  icon: typeof RefreshCw;
  points: string[];
  keywords: string;
}

const CONSUMER_RIGHTS: RightCardItem[] = [
  {
    id: 'return-7',
    title: 'سياسة الاستبدال والاسترجاع (7 أيام)',
    summary: 'حقك النظامي في إرجاع السلعة أو استبدالها خلال المهلة المحددة من تاريخ الشراء.',
    icon: RefreshCw,
    keywords: 'استبدال استرجاع 7 أيام فاتورة عيب مصنعي ترجيع',
    points: [
      'يحق للمستهلك استرجاع أو استبدال السلعة المعيبة أو غير المطابقة للمواصفات فوراً أو استرداد كامل قيمتها.',
      'يُتيح لك النظام متابعة مهلة 7 أيام عبر تفعيل خيار «تذكير مدة الاستبدال والاسترجاع» عند إضافة أي ضمان.',
      'لا يحق للمتجر تعليق عبارة «البضاعة المباعة لا ترد ولا تستبدل» لأنها تخالف نظام وزارة التجارة.',
      'في حال الشراء عبر المتاجر الإلكترونية يحق لك إلغاء الطلب أو استرجاع المنتج خلال 7 أيام من الاستلام وفق شروط اللائحة.',
    ],
  },
  {
    id: 'maintenance',
    title: 'حقوقك أثناء الصيانة والإصلاح',
    summary: 'المدة النظامية للإصلاح، توفير جهاز بديل عند التأخر، وحق الاسترداد عند تكرار العطل.',
    icon: Wrench,
    keywords: 'صيانة إصلاح 15 يوم جهاز بديل تأخر تكرار عطل وكيل',
    points: [
      'يلتزم الوكيل أو مركز الصيانة بإنهاء الإصلاح خلال 15 يوماً كحد أقصى من تاريخ تسليم الجهاز (للعيوب المشمولة بالضمان).',
      'يحق لك الحصول على منتج بديل مؤقت أو تعويض مالي يومي يعادل (1/400) من قيمة المنتج في حال تأخر الصيانة عن المدة المحددة.',
      'إذا تكرر العطل نفسه مرتين خلال فترة الضمان بعد إصلاحه، يحق لك المطالبة بمنتج جديد بديل أو استرداد كامل المبلغ.',
      'احرص دائماً على أخذ إيصال استلام للصيانة يوضح تاريخ التسليم ووصف العطل وحالة الجهاز.',
    ],
  },
  {
    id: 'warranty-terms',
    title: 'شروط الضمان الأساسية',
    summary: 'الفاتورة والرقم التسلسلي تغني عن الكرتون الأصلي، وما يشمله الضمان النظامي.',
    icon: ShieldCheck,
    keywords: 'كرتون أصلي رقم تسلسلي فاتورة ضمان سنتين عيوب مصنعية',
    points: [
      'المدة النظامية للضمان على الأجهزة الكهربائية والإلكترونية الجديدة في المملكة لا تقل عن سنتين.',
      'لا يحق للمتجر أو الوكيل رفض الضمان بسبب ضياع الكرتون الأصلي؛ الفاتورة أو الرقم التسلسلي (Serial / IMEI) تكفي لإثبات الحق.',
      'يشمل الضمان العيوب المصنعية وقطع الغيار وأجور اليد العاملة، ولا يشمل سوء الاستخدام أو الكسر أو السوائل.',
      'عند صيانة المنتج أو تبديل قطعة داخله، تُضاف مدة التوقف خارج يد المستهلك إلى مدة الضمان الأساسية.',
    ],
  },
  {
    id: 'spare-parts',
    title: 'توفير قطع الغيار والضمان الممتد',
    summary: 'التزامات الوكيل بتوفير قطع الغيار الأساسية وحرية اختيار الضمان الممتد.',
    icon: Scale,
    keywords: 'قطع غيار ضمان ممتد وكيل أسعار صيانة',
    points: [
      'يلتزم الوكيل بتوفير قطع الغيار ذات الطلب المستمر بشكل دائم، والقطع النادرة خلال 14 يوماً من تاريخ الطلب.',
      'يُعد شراء «الضمان الممتد» خياراً إضافياً اختيارياً ولا يحق للبائع إجبارك عليه أو ربطه بالضمان النظامي.',
      'يمكنك طلب نسخة رسمية من فاتورة الشراء إلكترونياً من المتجر وحفظها داخل تطبيق ضماني الذكي للرجوع إليها في أي وقت.',
    ],
  },
];

export function ConsumerRightsView({
  warranties,
  profile,
  onNotify,
}: ConsumerRightsViewProps) {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string>('return-7');
  const [selectedWarrantyId, setSelectedWarrantyId] = useState<string>(warranties[0]?.id ?? '');
  const [customIssue, setCustomIssue] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredRights = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CONSUMER_RIGHTS;
    return CONSUMER_RIGHTS.filter((item) => {
      const text = `${item.title} ${item.summary} ${item.keywords} ${item.points.join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }, [query]);

  const selectedWarranty = useMemo(
    () => warranties.find((w) => w.id === selectedWarrantyId) ?? warranties[0],
    [warranties, selectedWarrantyId]
  );

  const generatedComplaint = useMemo(() => {
    if (!selectedWarranty) return '';
    return generateMinistryComplaintText({
      store: selectedWarranty.branch
        ? `${selectedWarranty.store} (${selectedWarranty.branch})`
        : selectedWarranty.store,
      product: selectedWarranty.product,
      invoice: selectedWarranty.invoice,
      serialNumber: selectedWarranty.serialNumber,
      purchaseDateFormatted: formatArabicDate(selectedWarranty.purchase),
      issue: customIssue,
      customerName: profile.name,
      customerPhone: profile.phone,
    });
  }, [selectedWarranty, customIssue, profile.name, profile.phone]);

  const handleCopyComplaint = async () => {
    if (!generatedComplaint) return;
    try {
      await navigator.clipboard.writeText(generatedComplaint);
      setCopied(true);
      onNotify('تم نسخ نص شكوى وزارة التجارة (1900) بنجاح');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('تعذر النسخ التلقائي — يمكنك تحديد النص ونسخه يدوياً.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-[19px] font-bold text-[#0f5132]">
              اعرف حقك — حماية المستهلك في المملكة العربية السعودية
            </h2>
            <p className="mt-1 text-[13px] text-[#3f5c4d]">
              ملخص مبسّط لأبرز حقوقك النظامية في الضمان والصيانة والاستبدال وفق لوائح وزارة التجارة.
            </p>
          </div>

          <div className="relative w-full md:w-[290px]">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن أي حق أو حالة..."
              aria-label="ابحث في حقوق المستهلك"
              className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pr-10 pl-3 text-[13px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#198754] focus:bg-white"
            />
          </div>
        </div>
      </section>

      {/* Accordion Awareness Cards */}
      <section className="space-y-3" aria-label="البطاقات التوعوية">
        {filteredRights.length === 0 ? (
          <div className="rounded-2xl border border-[#dcebe2] bg-white p-10 text-center text-[14px] text-[#5d786a]">
            لا توجد نتائج مطابقة لكلمة البحث «{query}».
          </div>
        ) : (
          filteredRights.map((item) => {
            const Icon = item.icon;
            const isOpen = openId === item.id || query.trim() !== '';
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-xs transition-colors"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  className="flex min-h-[68px] w-full items-center justify-between gap-4 px-5 py-4 text-right transition-colors hover:bg-[#f7fbf8]"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-bold text-[#0f5132]">{item.title}</h3>
                      <p className="mt-0.5 text-[12px] text-[#5d786a]">{item.summary}</p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#5d786a] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#198754]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#e8f2ec] bg-[#fafdfb] px-5 py-4">
                    <ul className="space-y-2.5 text-[13px] leading-relaxed text-[#0f2e20]">
                      {item.points.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#198754]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Escalation & Complaints Generator */}
      <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3 border-b border-[#e8f2ec] pb-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#fceeee] text-[#c84b4b]">
            <FileWarning className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-bold text-[#0f5132]">التصعيد والشكاوى الرسمية</h2>
            <p className="mt-0.5 text-[12px] text-[#5d786a]">
              في حال مخالفة المتجر أو الوكيل يمكنك توليد نص شكوى جاهز ثم التواصل مباشرة مع وزارة التجارة.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label htmlFor="complaintWarranty" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                اختر الضمان لإرفاق بياناته
              </label>
              <div className="relative">
                <select
                  id="complaintWarranty"
                  value={selectedWarranty?.id ?? ''}
                  onChange={(e) => setSelectedWarrantyId(e.target.value)}
                  disabled={warranties.length === 0}
                  className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pl-9 pr-3 text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
                >
                  {warranties.length === 0 ? (
                    <option value="">لا توجد ضمانات محفوظة</option>
                  ) : (
                    warranties.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.product} — {w.store}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
              </div>
            </div>

            <div>
              <label htmlFor="complaintReason" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                سبب الشكوى (اختياري)
              </label>
              <textarea
                id="complaintReason"
                rows={4}
                value={customIssue}
                onChange={(e) => setCustomIssue(e.target.value)}
                placeholder="مثال: رفض الوكيل صيانة الجهاز بحجة عدم وجود الكرتون الأصلي رغم توفر الفاتورة والرقم التسلسلي."
                className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-[13px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <button
              type="button"
              disabled={!generatedComplaint}
              onClick={() => void handleCopyComplaint()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#146c43] disabled:opacity-50"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'تم نسخ نص الشكوى' : 'توليد ونسخ نص الشكوى'}</span>
            </button>
          </div>

          <div className="lg:col-span-7">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#0f5132]">معاينة نص الشكوى الجاهز</span>
              <span className="text-[#5d786a]">جاهز للصق في تطبيق بلاغ تجاري أو موقع الوزارة</span>
            </div>
            <pre className="min-h-[210px] whitespace-pre-wrap rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-4 font-sans text-[13px] leading-relaxed text-[#0f2e20]">
              {generatedComplaint || 'أضف ضماناً أولاً ليتم توليد نص الشكوى الرسمية تلقائياً.'}
            </pre>
          </div>
        </div>

        <div className="mt-5">
          <MinistryActionButtons />
        </div>
      </section>
    </div>
  );
}
