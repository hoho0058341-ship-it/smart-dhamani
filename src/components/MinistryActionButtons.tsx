import { ExternalLink, PhoneCall } from 'lucide-react';
import { useLanguage } from '../i18n';

function getBalaghTijariHref(): string {
  if (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)) {
    return 'https://play.google.com/store/apps/details?id=com.mci.balagh';
  }
  return 'https://mc.gov.sa';
}

interface MinistryActionButtonsProps {
  compact?: boolean;
}

/**
 * Exactly two harmonious direct-escalation actions for Saudi Ministry of Commerce
 * (1900 & Balagh Tijari) arranged in a single balanced row across mobile and desktop.
 */
export function MinistryActionButtons({ compact = false }: MinistryActionButtonsProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const balaghHref = getBalaghTijariHref();

  return (
    <div
      className={`grid grid-cols-2 gap-2.5 ${
        compact ? 'pt-1' : 'border-t border-[#e8f2ec] pt-4'
      }`}
    >
      <a
        href="tel:1900"
        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0f5132] px-2.5 py-2 text-center font-bold leading-tight text-white transition-colors hover:bg-[#0b3d26] sm:gap-2 sm:px-4 ${
          compact ? 'min-h-[46px] text-[12px] sm:text-[12.5px]' : 'min-h-[48px] text-[12.5px] sm:text-[13.5px]'
        }`}
      >
        <PhoneCall className="h-4 w-4 shrink-0" />
        <span>{isEn ? 'Call Directly (1900)' : 'اتصال مباشر (1900)'}</span>
      </a>

      <a
        href={balaghHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#198754] bg-[#f4faf6] px-2.5 py-2 text-center font-bold leading-tight text-[#0f5132] transition-colors hover:bg-[#e8f5ee] sm:gap-2 sm:px-4 ${
          compact ? 'min-h-[46px] text-[11.5px] sm:text-[12.5px]' : 'min-h-[48px] text-[12px] sm:text-[13.5px]'
        }`}
      >
        <ExternalLink className="h-4 w-4 shrink-0 text-[#198754]" />
        <span>
          {isEn ? 'Open Balagh Tijari App' : 'فتح تطبيق الوزارة (بلاغ تجاري)'}
        </span>
      </a>
    </div>
  );
}
