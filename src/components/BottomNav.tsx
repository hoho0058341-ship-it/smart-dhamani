import type { ComponentType } from 'react';
import type { NavView } from '../types/warranty';
import { useLanguage } from '../i18n';
import {
  ClaimsIcon,
  DashboardGridIcon,
  MyWarrantiesIcon,
  RightsScaleIcon,
  ScanInvoiceIcon,
} from './AppIcons';

interface BottomNavProps {
  activeView: NavView;
  openClaimsCount: number;
  onNavigate: (view: NavView) => void;
}

interface NavItem {
  view: NavView;
  labelAr: string;
  labelEn: string;
  Icon: ComponentType<{ className?: string }>;
  isActive: (view: NavView) => boolean;
}

const ITEMS: NavItem[] = [
  { view: 'dashboard', labelAr: 'لوحة التحكم', labelEn: 'Home', Icon: DashboardGridIcon, isActive: (v) => v === 'dashboard' },
  { view: 'warranties', labelAr: 'ضماناتي', labelEn: 'Warranties', Icon: MyWarrantiesIcon, isActive: (v) => v === 'warranties' || v === 'add' },
  { view: 'scan', labelAr: 'المسح', labelEn: 'Scan', Icon: ScanInvoiceIcon, isActive: (v) => v === 'scan' },
  { view: 'claims', labelAr: 'المطالبات', labelEn: 'Claims', Icon: ClaimsIcon, isActive: (v) => v === 'claims' },
  { view: 'rights', labelAr: 'اعرف حقك', labelEn: 'Rights', Icon: RightsScaleIcon, isActive: (v) => v === 'rights' },
];

export function BottomNav({ activeView, openClaimsCount, onNavigate }: BottomNavProps) {
  const { t, lang } = useLanguage();

  return (
    <nav
      aria-label={t.nav.mainMenu}
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#dcebe2] bg-white/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_22px_rgba(15,76,44,0.08)] lg:hidden"
    >
      <div className="mx-auto grid h-[64px] max-w-lg grid-cols-5 items-center gap-0 px-1 min-[431px]:h-[72px] min-[431px]:gap-0.5 min-[431px]:px-1.5">
        {ITEMS.map(({ view, labelAr, labelEn, Icon, isActive }) => {
          const active = isActive(activeView);
          return (
            <button
              key={view}
              type="button"
              onClick={() => onNavigate(view)}
              aria-label={view === 'scan' ? t.nav.scan : undefined}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0 rounded-2xl px-0.5 text-[9px] leading-tight min-[431px]:min-h-[56px] min-[431px]:gap-0.5 min-[431px]:text-[10px] font-bold transition-colors min-[400px]:text-[11px] ${
                active ? 'bg-gradient-to-b from-[#fdf6e0] to-[#e7f6ee] text-[#0f4c2c]' : 'text-[#6c8276] hover:text-[#0f4c2c]'
              }`}
            >
              {active && (
                <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-gradient-to-l from-[#d4a63a] to-[#f0cb6c]" aria-hidden="true" />
              )}
              <span className="relative">
                <Icon
                  className={`nav-icon-3d h-[23px] w-[23px] min-[431px]:h-[27px] min-[431px]:w-[27px] drop-shadow-[0_2px_2px_rgba(15,76,44,0.25)] ${
                    active ? 'scale-110' : 'opacity-80 saturate-[0.85]'
                  }`}
                />
                {view === 'claims' && openClaimsCount > 0 && (
                  <span className="absolute -top-0.5 -end-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#d94d4d]" />
                )}
              </span>
              <span className="max-w-full text-center">
                {view === 'claims' ? t.nav.claims : lang === 'ar' ? labelAr : labelEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
