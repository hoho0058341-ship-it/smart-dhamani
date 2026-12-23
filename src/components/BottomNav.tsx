import {
  FileText,
  LayoutDashboard,
  Scale,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import type { NavView } from '../types/warranty';

interface BottomNavProps {
  activeView: NavView;
  openClaimsCount: number;
  onNavigate: (view: NavView) => void;
}

/**
 * Fixed mobile-first bottom navigation bar with 5 ordered items and an elevated
 * circular emerald camera/scanner action in the center.
 */
export function BottomNav({
  activeView,
  openClaimsCount,
  onNavigate,
}: BottomNavProps) {
  const isDashboard = activeView === 'dashboard';
  const isWarranties = activeView === 'warranties' || activeView === 'add';
  const isScan = activeView === 'scan';
  const isClaims = activeView === 'claims';
  const isRights = activeView === 'rights';

  return (
    <nav
      aria-label="التنقل السفلي"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#dcebe2] bg-white/98 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_22px_rgba(15,81,50,0.08)] backdrop-blur-xs lg:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-center px-1">
        {/* 1. لوحة التحكم */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          aria-current={isDashboard ? 'page' : undefined}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors ${
            isDashboard ? 'text-[#0f5132]' : 'text-[#6c8276] hover:text-[#0f5132]'
          }`}
        >
          <LayoutDashboard
            className={`h-[21px] w-[21px] ${isDashboard ? 'text-[#198754]' : ''}`}
            strokeWidth={isDashboard ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">لوحة التحكم</span>
        </button>

        {/* 2. ضماناتي */}
        <button
          type="button"
          onClick={() => onNavigate('warranties')}
          aria-current={isWarranties ? 'page' : undefined}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors ${
            isWarranties ? 'text-[#0f5132]' : 'text-[#6c8276] hover:text-[#0f5132]'
          }`}
        >
          <ShieldCheck
            className={`h-[21px] w-[21px] ${isWarranties ? 'text-[#198754]' : ''}`}
            strokeWidth={isWarranties ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">ضماناتي</span>
        </button>

        {/* 3. Center floating emerald scanner button */}
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            aria-label="ماسح الكاميرا"
            aria-current={isScan ? 'page' : undefined}
            className={`-mt-7 grid h-[58px] w-[58px] place-items-center rounded-full border-4 border-white bg-[#198754] text-white shadow-[0_6px_18px_rgba(25,135,84,0.42)] transition-transform hover:bg-[#146c43] active:scale-95 ${
              isScan ? 'bg-[#0f5132] ring-2 ring-[#198754]/40' : ''
            }`}
          >
            <ScanLine className="h-[26px] w-[26px]" strokeWidth={2.2} />
          </button>
          <span
            className={`mt-0.5 text-[10px] font-bold ${
              isScan ? 'text-[#0f5132]' : 'text-[#3f5c4d]'
            }`}
          >
            المسح
          </span>
        </div>

        {/* 4. المطالبات */}
        <button
          type="button"
          onClick={() => onNavigate('claims')}
          aria-current={isClaims ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors ${
            isClaims ? 'text-[#0f5132]' : 'text-[#6c8276] hover:text-[#0f5132]'
          }`}
        >
          <span className="relative">
            <FileText
              className={`h-[21px] w-[21px] ${isClaims ? 'text-[#198754]' : ''}`}
              strokeWidth={isClaims ? 2.3 : 1.9}
            />
            {openClaimsCount > 0 && (
              <span className="absolute -top-1 -left-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#d94d4d]" />
            )}
          </span>
          <span className="whitespace-nowrap">المطالبات</span>
        </button>

        {/* 5. اعرف حقك */}
        <button
          type="button"
          onClick={() => onNavigate('rights')}
          aria-current={isRights ? 'page' : undefined}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors ${
            isRights ? 'text-[#0f5132]' : 'text-[#6c8276] hover:text-[#0f5132]'
          }`}
        >
          <Scale
            className={`h-[21px] w-[21px] ${isRights ? 'text-[#198754]' : ''}`}
            strokeWidth={isRights ? 2.3 : 1.9}
          />
          <span className="whitespace-nowrap">اعرف حقك</span>
        </button>
      </div>
    </nav>
  );
}
