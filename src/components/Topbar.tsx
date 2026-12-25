import { Bell, LogIn, Menu, Store } from 'lucide-react';
import type { NavView, PortalSession } from '../types/warranty';

interface TopbarProps {
  activeView: NavView;
  isEditing: boolean;
  alertsCount: number;
  portalSession: PortalSession | null;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onGoHome: () => void;
  onOpenPortal: () => void;
}

const VIEW_TITLES: Record<NavView, string> = {
  dashboard: 'لوحة التحكم',
  scan: 'مسح الفاتورة والباركود',
  warranties: 'ضماناتي',
  add: 'إضافة ضمان يدوياً',
  claims: 'المطالبات',
  offers: 'عروض المتاجر',
  rights: 'اعرف حقك',
  settings: 'الإعدادات والنسخ الاحتياطي',
};

export function Topbar({
  activeView,
  isEditing,
  alertsCount,
  portalSession,
  onOpenMobileMenu,
  onOpenNotifications,
  onGoHome,
  onOpenPortal,
}: TopbarProps) {
  const subtitle =
    activeView === 'add' && isEditing ? 'تعديل بيانات الضمان' : VIEW_TITLES[activeView];
  const isGuest = !portalSession || portalSession.isGuest;

  return (
    <header className="no-print sticky top-0 z-20 overflow-hidden rounded-b-[24px] bg-[#0f5132] text-white shadow-[0_6px_18px_rgba(15,81,50,0.16)]">
      {/* Subtle geometric background pattern (opacity: 0.08) */}
      <div
        className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
        aria-hidden="true"
      />

      <div className="relative flex h-[74px] items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6 lg:h-[78px] lg:px-8">
        {/* Right side: Menu button on mobile + page context on desktop */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="فتح القائمة الجانبية"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden lg:flex lg:items-center lg:gap-3">
            <h1 className="truncate text-[20px] font-bold tracking-tight text-white">
              {subtitle}
            </h1>
          </div>
        </div>

        {/* Center (mobile): Shield icon + concise "ضماني الذكي" */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="ضماني الذكي | Smart Dhamani — الرئيسية"
          className="flex min-w-0 shrink items-center gap-2 rounded-xl px-1 py-1 transition-opacity hover:opacity-90 lg:hidden"
        >
          <span className="grid h-8.5 w-8.5 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm">
            <img
              src={`${import.meta.env.BASE_URL}logo-shield.png`}
              alt="درع ضماني الذكي"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="truncate whitespace-nowrap text-[16px] font-extrabold tracking-tight text-white">
            ضماني الذكي
          </span>
        </button>

        {/* Left side: Account/Login button (mobile & desktop) + bell */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoHome}
            aria-label="ضماني الذكي | Smart Dhamani"
            className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 lg:flex"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-white p-0.5">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt="شعار ضماني الذكي"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="text-[13px] font-bold text-white">ضماني الذكي</span>
            <span className="text-white/40">|</span>
            <span className="font-mono text-[10px] tracking-[0.12em] text-[#b4e0c8]">
              Smart Dhamani
            </span>
          </button>

          {/* Compact mobile login / business switch button */}
          <button
            type="button"
            onClick={onOpenPortal}
            aria-label={isGuest ? 'تسجيل الدخول أفراد وشركات' : 'تبديل الحساب أفراد وشركات'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 lg:hidden"
          >
            {isGuest ? (
              <LogIn className="h-[18px] w-[18px] text-[#a7f3d0]" />
            ) : (
              <Store className="h-[18px] w-[18px] text-[#a7f3d0]" />
            )}
          </button>

          {/* Desktop label button */}
          <button
            type="button"
            onClick={onOpenPortal}
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/20 lg:flex"
          >
            {isGuest ? (
              <>
                <LogIn className="h-4 w-4 text-[#a7f3d0]" />
                <span>تسجيل الدخول (أفراد / شركات)</span>
              </>
            ) : (
              <>
                <Store className="h-4 w-4 text-[#a7f3d0]" />
                <span>أفراد / شركات</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={alertsCount > 0 ? `التنبيهات (${alertsCount})` : 'التنبيهات'}
            className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 lg:h-11 lg:w-11"
          >
            <Bell className="h-[19px] w-[19px]" />
            {alertsCount > 0 && (
              <span className="absolute -top-1 -left-1 grid h-[20px] min-w-[20px] place-items-center rounded-full border-2 border-[#0f5132] bg-[#d94d4d] px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                {alertsCount > 9 ? '9+' : alertsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
