import { ArrowLeft, ArrowRight, Bell, LogIn, Menu, RefreshCw, Store } from 'lucide-react';
import type { NavView, PortalSession } from '../types/warranty';
import { LanguageToggleButton, useLanguage } from '../i18n';
import { APP_VERSION_LABEL } from '../utils/appUpdate';

interface TopbarProps {
  activeView: NavView;
  isEditing: boolean;
  alertsCount: number;
  portalSession: PortalSession | null;
  canReturnToMerchant?: boolean;
  onReturnToMerchant?: () => void;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onGoHome: () => void;
  onOpenPortal: () => void;
  syncing?: boolean;
  syncLabel?: string | null;
  onRefresh?: () => void;
}

export function Topbar({
  activeView,
  isEditing,
  alertsCount,
  portalSession,
  canReturnToMerchant = false,
  onReturnToMerchant,
  onOpenMobileMenu,
  onOpenNotifications,
  onGoHome,
  onOpenPortal,
  syncing = false,
  syncLabel = null,
  onRefresh,
}: TopbarProps) {
  const { t, lang, isRTL } = useLanguage();
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;

  const viewTitles: Record<NavView, string> = {
    dashboard: t.nav.dashboard,
    scan: t.nav.scan,
    warranties: t.nav.warranties,
    add: isEditing ? t.warranties.editTitle : t.nav.add,
    claims: t.nav.claims,
    offers: t.nav.offers,
    rights: t.nav.rights,
    promo: t.nav.promo,
    settings: t.nav.settings,
  };

  const subtitle = viewTitles[activeView];
  const isGuest = !portalSession || portalSession.isGuest;

  return (
    <header className="app-topbar no-print sticky top-0 z-20 overflow-hidden rounded-b-[24px] border-b-4 border-[#d4a63a] bg-gradient-to-l from-[#0a3820] via-[#0f4c2c] to-[#1b6b3e] text-white shadow-[0_6px_18px_rgba(15,76,44,0.16)]">
      <div
        className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
        aria-hidden="true"
      />

      <div className="relative flex h-[64px] w-full max-w-full items-center justify-between gap-1 px-1.5 min-[431px]:h-[74px] sm:gap-3 sm:px-6 sm:gap-3 sm:px-6 lg:h-[78px] lg:px-8">
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t.nav.mainMenu}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 min-[431px]:h-10 min-[431px]:w-10 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden lg:flex lg:items-center lg:gap-3">
            <h1 className="truncate text-[20px] font-bold tracking-tight text-white">
              {subtitle}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoHome}
          aria-label={t.brandName}
          className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-0.5 py-1 transition-opacity hover:opacity-90 lg:hidden"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 min-[431px]:h-8 min-[431px]:w-8 shadow-sm">
            <img
              src={`${import.meta.env.BASE_URL}logo-shield.png`}
              alt={t.brandName}
              className="h-full w-full object-contain"
            />
          </span>
          <span className="whitespace-nowrap text-[14px] font-extrabold min-[431px]:text-[14px] leading-none tracking-tight text-white min-[400px]:text-[15px] sm:text-[16px]">
            {t.brandName}
          </span>
          <span className="shrink-0 rounded-full bg-gradient-to-b from-[#f0cb6c] to-[#d4a63a] px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-[#0a3820]">{APP_VERSION_LABEL}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onGoHome}
            aria-label={`${t.brandName} | ${t.brandAlt}`}
            className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 lg:flex"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-white p-0.5">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt={t.brandName}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="text-[13px] font-bold text-white">{t.brandName}</span>
            <span className="text-white/40">|</span>
            <span className="font-mono text-[10px] tracking-[0.12em] text-[#b4e0c8]">
              {t.brandAlt}
            </span>
          </button>

          {/* Language Switcher in Topbar */}
          <LanguageToggleButton variant="header" className="min-h-[40px] px-2.5 max-[430px]:hidden sm:px-3" />

          {/* Compact mobile login / business switch button */}
          <button
            type="button"
            onClick={onOpenPortal}
            aria-label={isGuest ? t.auth.submitLogin : t.header.roleMerchant}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 max-[430px]:hidden min-[431px]:h-10 min-[431px]:w-10 lg:hidden"
          >
            {isGuest ? (
              <LogIn className="h-[18px] w-[18px] text-[#a7f3d0]" />
            ) : (
              <Store className="h-[18px] w-[18px] text-[#a7f3d0]" />
            )}
          </button>

          {canReturnToMerchant && onReturnToMerchant && (
            <button
              type="button"
              onClick={onReturnToMerchant}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-white px-2.5 text-[11.5px] font-extrabold text-[#0f4c2c] shadow-xs transition-colors hover:bg-[#e8f5ee] sm:px-3 sm:text-[12px]"
            >
              <BackIcon className="h-3.5 w-3.5 text-[#1b6b3e]" />
              <span>{lang === 'ar' ? 'رجوع للتاجر' : 'Back to Merchant'}</span>
            </button>
          )}

          {/* Desktop label button */}
          <button
            type="button"
            onClick={onOpenPortal}
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/20 lg:flex"
          >
            {isGuest ? (
              <>
                <LogIn className="h-4 w-4 text-[#a7f3d0]" />
                <span>{lang === 'ar' ? 'تسجيل الدخول (أفراد / شركات)' : 'Sign In (Personal / Business)'}</span>
              </>
            ) : (
              <>
                <Store className="h-4 w-4 text-[#a7f3d0]" />
                <span>{lang === 'ar' ? 'أفراد / شركات' : 'Switch Portal'}</span>
              </>
            )}
          </button>


          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={syncing}
              aria-label={lang === 'ar' ? 'تحديث' : 'Refresh'}
              title={syncLabel ?? (lang === 'ar' ? 'تحديث' : 'Refresh')}
              className="flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2 min-[431px]:h-10 min-[431px]:w-auto min-[431px]:px-2.5 text-[12px] font-extrabold text-white transition-colors hover:bg-white/20 disabled:cursor-wait disabled:opacity-70 lg:h-11"
            >
              <RefreshCw className={`h-[18px] w-[18px] ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden min-[420px]:inline">{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={alertsCount > 0 ? `${t.header.notifications} (${alertsCount})` : t.header.notifications}
            className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/15 min-[431px]:h-10 min-[431px]:w-10 bg-white/10 text-white transition-colors hover:bg-white/20 lg:h-11 lg:w-11"
          >
            <Bell className="h-[19px] w-[19px]" />
            {alertsCount > 0 && (
              <span className="absolute -top-1 -end-1 grid h-[20px] min-w-[20px] place-items-center rounded-full border-2 border-[#0f4c2c] bg-[#d94d4d] px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                {alertsCount > 9 ? '9+' : alertsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
