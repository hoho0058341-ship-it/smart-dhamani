import {
  FileText,
  LayoutDashboard,
  Scale,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import type { NavView } from '../types/warranty';
import { useLanguage } from '../i18n';

interface BottomNavProps {
  activeView: NavView;
  openClaimsCount: number;
  onNavigate: (view: NavView) => void;
}

export function BottomNav({
  activeView,
  openClaimsCount,
  onNavigate,
}: BottomNavProps) {
  const { t, lang } = useLanguage();
  const isDashboard = activeView === 'dashboard';
  const isWarranties = activeView === 'warranties' || activeView === 'add';
  const isScan = activeView === 'scan';
  const isClaims = activeView === 'claims';
  const isRights = activeView === 'rights';

  return (
    <nav
      aria-label={t.nav.mainMenu}
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#dcebe2] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_22px_rgba(15,81,50,0.08)] lg:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-center gap-0.5 px-1.5">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          aria-current={isDashboard ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] min-[400px]:text-[11px] font-bold transition-colors ${
            isDashboard ? 'text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
          }`}
        >
          {isDashboard && <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />}
          <LayoutDashboard
            className={`nav-icon-3d h-[21px] w-[21px] ${isDashboard ? 'text-[#10B981]' : ''}`}
            strokeWidth={isDashboard ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">{lang === 'ar' ? 'لوحة التحكم' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('warranties')}
          aria-current={isWarranties ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] min-[400px]:text-[11px] font-bold transition-colors ${
            isWarranties ? 'text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
          }`}
        >
          {isWarranties && <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />}
          <ShieldCheck
            className={`nav-icon-3d h-[21px] w-[21px] ${isWarranties ? 'text-[#10B981]' : ''}`}
            strokeWidth={isWarranties ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">{lang === 'ar' ? 'ضماناتي' : 'Warranties'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('scan')}
          aria-label={t.nav.scan}
          aria-current={isScan ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold transition-colors min-[400px]:text-[11px] ${
            isScan ? 'text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
          }`}
        >
          {isScan && <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />}
          <ScanLine
            className={`nav-icon-3d h-[21px] w-[21px] ${isScan ? 'text-[#10B981]' : ''}`}
            strokeWidth={isScan ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">{lang === 'ar' ? 'المسح' : 'Scan'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('claims')}
          aria-current={isClaims ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] min-[400px]:text-[11px] font-bold transition-colors ${
            isClaims ? 'text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
          }`}
        >
          {isClaims && <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />}
          <span className="relative">
            <FileText
              className={`nav-icon-3d h-[21px] w-[21px] ${isClaims ? 'text-[#10B981]' : ''}`}
              strokeWidth={isClaims ? 2.3 : 1.9}
            />
            {openClaimsCount > 0 && (
              <span className="absolute -top-1 -end-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#d94d4d]" />
            )}
          </span>
          <span className="whitespace-nowrap">{t.nav.claims}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rights')}
          aria-current={isRights ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] min-[400px]:text-[11px] font-bold transition-colors ${
            isRights ? 'text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
          }`}
        >
          {isRights && <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />}
          <Scale
            className={`nav-icon-3d h-[21px] w-[21px] ${isRights ? 'text-[#10B981]' : ''}`}
            strokeWidth={isRights ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">{lang === 'ar' ? 'اعرف حقك' : 'Rights'}</span>
        </button>
      </div>
    </nav>
  );
}
