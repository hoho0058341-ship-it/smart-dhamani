import { useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Mail,
  MessagesSquare,
  Scale,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useLanguage } from '../i18n';
import { currentBalaghTijariHref } from '../utils/balaghTijari';
import { CharterIcon } from './AppIcons';

interface CharterItem {
  id: string;
  icon: typeof FileText;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

const CUSTOMER_ITEMS: CharterItem[] = [
  {
    id: 'customer-clarity',
    icon: FileText,
    titleAr: 'وضوح بيانات الضمان والفاتورة',
    titleEn: 'Clear warranty and invoice data',
    bodyAr:
      'يحق للعميل الاطلاع على بيانات المنشأة وسجلها التجاري والمنتج ورقمه التسلسلي (سيريال/IMEI) وسعره. كما تظهر له تواريخ بدء الضمان وانتهائه بوضوح قبل الاعتماد.',
    bodyEn:
      'The customer can see the establishment and its commercial registration, the product, its serial/IMEI and price. Warranty start and end dates are shown clearly before approval.',
  },
  {
    id: 'customer-consent',
    icon: Eye,
    titleAr: 'الاطلاع والموافقة المسبقة',
    titleEn: 'Prior review and consent',
    bodyAr:
      'لا يُفعَّل الضمان على حساب العميل إلا بعد اطلاعه على بياناته وشروطه. ويكون قبوله صريحاً قبل إتمام الإصدار أو النقل إليه.',
    bodyEn:
      'A warranty is only activated on the customer account after they review its data and terms. Their acceptance must be explicit before issuance or transfer is completed.',
  },
  {
    id: 'customer-claims',
    icon: MessagesSquare,
    titleAr: 'رفع المطالبات ومتابعتها رقمياً',
    titleEn: 'Digital claims and follow-up',
    bodyAr:
      'يستطيع العميل رفع مطالبة الصيانة ومتابعة حالتها ورد المنشأة من داخل التطبيق. ويُحفظ سجل الصيانة مرتبطاً بالضمان للرجوع إليه عند الحاجة.',
    bodyEn:
      'The customer can submit a maintenance claim and follow its status and the establishment reply inside the app. The maintenance record stays linked to the warranty for later reference.',
  },
  {
    id: 'customer-transfer',
    icon: ArrowLeftRight,
    titleAr: 'نقل ملكية الضمان',
    titleEn: 'Transferring warranty ownership',
    bodyAr:
      'يجوز نقل الضمان الساري إلى مشترٍ جديد عند بيع المنتج. ويتم النقل موثقاً عبر قنوات قبول لمرة واحدة تحفظ حق الطرفين.',
    bodyEn:
      'A valid warranty may be transferred to a new buyer when the product is sold. The transfer is documented through one-time acceptance channels that protect both parties.',
  },
  {
    id: 'customer-escalation',
    icon: Scale,
    titleAr: 'التصعيد ورفع بلاغ تجاري',
    titleEn: 'Escalation and commercial report',
    bodyAr:
      'عند عدم استجابة المنشأة أو رفضها المطالبة دون مبرر، يحق للعميل التصعيد. ويكون ذلك برفع بلاغ تجاري إلى وزارة التجارة عبر القنوات الرسمية.',
    bodyEn:
      'If the establishment does not respond or rejects a claim without justification, the customer may escalate. This is done by filing a commercial report with the Ministry of Commerce through official channels.',
  },
];

const MERCHANT_ITEMS: CharterItem[] = [
  {
    id: 'merchant-documentation',
    icon: ClipboardCheck,
    titleAr: 'التوثيق المسبق قبل القبول',
    titleEn: 'Documentation before acceptance',
    bodyAr:
      'توثّق المنشأة المنتج والفاتورة والرقم التسلسلي وحالة المنتج وشروط الضمان. ويُعرض ذلك على العميل قبل قبوله الضمان.',
    bodyEn:
      'The establishment documents the product, invoice, serial number, product condition and warranty terms. These are shown to the customer before they accept the warranty.',
  },
  {
    id: 'merchant-inspection',
    icon: Wrench,
    titleAr: 'الفحص الفني الموثق',
    titleEn: 'Documented technical inspection',
    bodyAr:
      'عند استلام مطالبة، تجري المنشأة فحصاً فنياً موثقاً وتدوّن تقريرها. ويصل الرد إلى العميل ويُحفظ في سجل التدقيق (Audit Log).',
    bodyEn:
      'When a claim is received, the establishment performs a documented technical inspection and records its report. The reply reaches the customer and is kept in the Audit Log.',
  },
  {
    id: 'merchant-rejection',
    icon: ShieldAlert,
    titleAr: 'رفض المطالبة غير المستحقة',
    titleEn: 'Rejecting ineligible claims',
    bodyAr:
      'يحق للمنشأة رفض مطالبة ناتجة عن سوء استخدام أو بعد انتهاء الضمان أو عند عدم تطابق الرقم التسلسلي. ويلزمها توضيح سبب الرفض للعميل بوضوح.',
    bodyEn:
      'The establishment may reject a claim caused by misuse, after warranty expiry, or when the serial number does not match. It must clearly explain the reason for rejection to the customer.',
  },
  {
    id: 'merchant-transparency',
    icon: Lock,
    titleAr: 'الشفافية وسرية البيانات',
    titleEn: 'Transparency and data confidentiality',
    bodyAr:
      'تبقى بيانات الضمان ثابتة بعد قبول العميل ولا تُغيَّر دون توثيق. وتلتزم المنشأة بحماية سرية بيانات عملائها وعدم مشاركتها لغير غرض الضمان.',
    bodyEn:
      'Warranty data stays fixed after customer acceptance and is not changed without documentation. The establishment must protect customer data confidentiality and not share it beyond the warranty purpose.',
  },
  {
    id: 'merchant-control',
    icon: KeyRound,
    titleAr: 'الرقابة الداخلية وتوثيق المُصدِر',
    titleEn: 'Internal control and issuer record',
    bodyAr:
      'تستخدم المنشأة رمز PIN للرقابة الداخلية على إصدار الضمانات. ويُوثَّق الموظف المُصدِر لكل ضمان لضمان المساءلة والمتابعة.',
    bodyEn:
      'The establishment uses a PIN for internal control over warranty issuance. The issuing employee is recorded for every warranty to ensure accountability and follow-up.',
  },
];

/** Settings entry card that opens the charter page. */
export function CharterSettingsEntry({ onOpen }: { onOpen: () => void }) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const Chevron = isEn ? ChevronRight : ChevronLeft;
  return (
    <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[56px] w-full min-w-0 items-center gap-3 text-start"
      >
        <CharterIcon className="h-12 w-12 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-extrabold leading-snug text-[#0f4c2c]">
            {isEn ? 'Merchant & Customer Rights Charter' : 'ميثاق حقوق التاجر والعميل'}
          </span>
          <span className="mt-0.5 block text-[12px] leading-relaxed text-[#5d786a]">
            {isEn
              ? 'Rights and obligations of both parties, in one clear document.'
              : 'حقوق والتزامات الطرفين في وثيقة واحدة واضحة.'}
          </span>
        </span>
        <Chevron className="h-5 w-5 shrink-0 text-[#d4a63a]" aria-hidden="true" />
      </button>
    </section>
  );
}

/** Charter page shown inside Settings, with customer / merchant tabs. */
export function RightsCharterView({ onBack }: { onBack: () => void }) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [tab, setTab] = useState<'customer' | 'merchant'>('customer');
  const items = tab === 'customer' ? CUSTOMER_ITEMS : MERCHANT_ITEMS;
  const balaghHref = currentBalaghTijariHref();
  const opensInstalledApp = balaghHref.startsWith('intent:');
  const BackChevron = isEn ? ChevronLeft : ChevronRight;

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[13px] font-bold text-[#0f4c2c] transition hover:bg-[#e8f5ee]"
      >
        <BackChevron className="h-4 w-4 text-[#d4a63a]" aria-hidden="true" />
        <span>{isEn ? 'Back to Settings' : 'عودة إلى الإعدادات'}</span>
      </button>

      <section className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-xs">
        <div className="bg-gradient-to-b from-[#14532d] to-[#0f4c2c] px-4 py-5 text-center sm:px-6">
          <CharterIcon className="mx-auto h-16 w-16" />
          <h2 className="mt-2 text-[18px] font-extrabold leading-snug text-white sm:text-[20px]">
            {isEn ? 'Merchant & Customer Rights Charter' : 'ميثاق حقوق التاجر والعميل'}
          </h2>
          <p className="mx-auto mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#d4a63a]/60 bg-white/10 px-3 py-1.5 text-[11.5px] font-bold leading-relaxed text-[#f0cb6c]">
            <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? 'A guidance document to ensure transparency and protect the rights of all parties'
                : 'وثيقة إرشادية لضمان الشفافية وحفظ حقوق جميع الأطراف'}
            </span>
          </p>
        </div>

        <div className="p-3.5 sm:p-5">
          <div
            role="tablist"
            aria-label={isEn ? 'Charter sections' : 'أقسام الميثاق'}
            className="grid grid-cols-2 gap-2 rounded-2xl border border-[#dcebe2] bg-[#f7fbf8] p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'customer'}
              onClick={() => setTab('customer')}
              className={`min-h-[48px] min-w-0 rounded-xl px-2 text-[12.5px] font-extrabold leading-snug transition sm:text-[13.5px] ${
                tab === 'customer'
                  ? 'bg-[#0f4c2c] text-white shadow-xs'
                  : 'text-[#0f4c2c] hover:bg-[#e8f5ee]'
              }`}
            >
              {isEn ? 'Customer (Consumer) Rights' : 'حقوق العميل (المستهلك)'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'merchant'}
              onClick={() => setTab('merchant')}
              className={`min-h-[48px] min-w-0 rounded-xl px-2 text-[12.5px] font-extrabold leading-snug transition sm:text-[13.5px] ${
                tab === 'merchant'
                  ? 'bg-[#0f4c2c] text-white shadow-xs'
                  : 'text-[#0f4c2c] hover:bg-[#e8f5ee]'
              }`}
            >
              {isEn ? 'Merchant (Establishment) Rights & Duties' : 'حقوق والتزامات التاجر (المنشأة)'}
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className="flex min-w-0 items-start gap-3 rounded-2xl border border-[#dcebe2] bg-[#fcfefd] p-3.5 shadow-xs sm:gap-4 sm:p-4"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-[#1b6b3e] to-[#0f4c2c] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_5px_rgba(15,76,44,0.25)]">
                    <Icon className="h-5 w-5 text-[#f0cb6c]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[14.5px] font-extrabold leading-snug text-[#0f4c2c]">
                      {isEn ? item.titleEn : item.titleAr}
                    </h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#3f5c4d]">
                      {isEn ? item.bodyEn : item.bodyAr}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          <p
            dir="rtl"
            className="mt-5 rounded-2xl border border-[#d4a63a]/50 bg-[#fdf6e0] px-4 py-3.5 text-center text-[12.5px] font-semibold leading-relaxed text-[#0f4c2c]"
          >
            يُعد تطبيق (ضماني الذكي) منصة تقنية لتوثيق وحفظ الضمانات وسجلات الصيانة وتسهيل التواصل بين الطرفين. يخضع تطبيق وحماية الحقوق للأنظمة واللوائح المعمول بها لدى وزارة التجارة في المملكة العربية السعودية.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href="mailto:info.smartdhamani@gmail.com"
              className="inline-flex min-h-[50px] min-w-0 items-center justify-center gap-2 rounded-xl bg-[#0f4c2c] px-3 py-2 text-center text-[13px] font-extrabold leading-snug text-white transition hover:bg-[#0a3820]"
            >
              <Mail className="h-4 w-4 shrink-0 text-[#f0cb6c]" aria-hidden="true" />
              <span className="min-w-0">
                {isEn ? 'Contact Technical Support' : 'التواصل مع الدعم الفني'}
                <span dir="ltr" className="block break-all text-[11px] font-bold text-[#a7f3d0]">
                  info.smartdhamani@gmail.com
                </span>
              </span>
            </a>
            <a
              href={balaghHref}
              {...(opensInstalledApp ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
              className="inline-flex min-h-[50px] min-w-0 items-center justify-center gap-2 rounded-xl border-2 border-[#d4a63a] bg-white px-3 py-2 text-center text-[13px] font-extrabold leading-snug text-[#0f4c2c] transition hover:bg-[#fdf6e0]"
            >
              <ExternalLink className="h-4 w-4 shrink-0 text-[#d4a63a]" aria-hidden="true" />
              <span>{isEn ? 'File a Commercial Report (Ministry of Commerce)' : 'رفع بلاغ تجاري (وزارة التجارة)'}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
