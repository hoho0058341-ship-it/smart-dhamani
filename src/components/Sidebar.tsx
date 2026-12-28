import { useState } from 'react';
import { LogOut, Store, X } from 'lucide-react';
import {
  AddWarrantyIcon,
  ClaimsIcon,
  DashboardGridIcon,
  MyWarrantiesIcon,
  OffersIcon,
  PromoVideoIcon,
  RightsScaleIcon,
  ScanInvoiceIcon,
  SettingsGearIcon,
  StoreIcon,
} from './AppIcons';
import type { NavView, PortalSession, UserProfile } from '../types/warranty';
import { useLanguage } from '../i18n';
import { maskEmail, maskPhone } from '../utils/warrantyLogic';
import { AppUpdateMenuItem } from './AppUpdateMenuItem';

interface SidebarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  profile: UserProfile;
  openClaimsCount: number;
  warrantiesCount: number;
  activeOffersCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenPortal: () => void;
  onOpenDemoMerchant: () => void;
  onLogout: () => void;
  portalSession: PortalSession | null;
}

export function Sidebar({
  activeView,
  onNavigate,
  profile,
  openClaimsCount,
  warrantiesCount,
  activeOffersCount = 0,
  mobileOpen,
  onCloseMobile,
  onOpenPortal,
  onOpenDemoMerchant,
  onLogout,
  portalSession,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { t, isRTL, lang } = useLanguage();

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: DashboardGridIcon },
    { id: 'scan', label: t.nav.scan, icon: ScanInvoiceIcon },
    { id: 'warranties', label: t.nav.warranties, icon: MyWarrantiesIcon, count: warrantiesCount },
    { id: 'add', label: t.nav.add, icon: AddWarrantyIcon },
    { id: 'claims', label: t.nav.claims, icon: ClaimsIcon, count: openClaimsCount || undefined },
    { id: 'offers', label: t.nav.offers, icon: OffersIcon, count: activeOffersCount || undefined },
    { id: 'rights', label: t.nav.rights, icon: RightsScaleIcon },
    { id: 'promo', label: t.nav.promo, icon: PromoVideoIcon },
    { id: 'settings', label: t.nav.settings, icon: SettingsGearIcon },
  ];

  const handleSelect = (view: NavView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const initial = profile.name.trim().charAt(0) || (lang === 'ar' ? 'م' : 'U');
  const closedTranslateClass = isRTL ? 'translate-x-full' : '-translate-x-full';

  return (
    <>
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-[#09291a]/50 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label={t.nav.mainMenu}
        className={`no-print fixed inset-y-0 start-0 z-40 flex w-[min(262px,86vw)] flex-col bg-[#0f5132] text-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : closedTranslateClass
        }`}
      >
        <div className="safe-top-drawer px-4 pb-5 pt-5">
          <div className="relative">
            <button
              type="button"
              onClick={() => handleSelect('dashboard')}
              aria-label={t.brandName}
              className="flex w-full flex-col items-center justify-center rounded-2xl bg-white px-4 py-3 shadow-sm transition-transform hover:scale-[1.01] focus-visible:outline-white"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo-full-trimmed.png`}
                alt={t.brandName}
                className="h-[92px] w-auto object-contain"
              />
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.nav.close}
              className="absolute top-2 end-2 grid h-9 w-9 place-items-center rounded-xl text-[#0f5132]/75 hover:bg-[#e8f5ee] hover:text-[#0f5132] lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[50px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-start text-[14px] transition-colors ${
                  isActive
                    ? 'bg-white font-bold text-[#0f5132]'
                    : 'font-medium text-[#d8efe2] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <span className="nav-icon-3d grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eef8f2] shadow-sm">
                    <Icon className="h-9 w-9" />
                  </span>
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-[#0f5132]/75' : 'text-[#b4dcc7]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
          {/* تحت الإعدادات مباشرة كما طلب حسن */}
          <AppUpdateMenuItem />
        </nav>

        <div className="mt-auto space-y-2 border-t border-white/15 p-4">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenPortal();
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12.5px] font-bold text-white transition-colors hover:bg-white/20"
          >
            <StoreIcon className="h-7 w-7 shrink-0" />
            <span className="truncate">
              {!portalSession || portalSession.isGuest
                ? lang === 'ar'
                  ? 'تسجيل الدخول (أفراد / شركات)'
                  : 'Sign In (Personal / Business)'
                : lang === 'ar'
                  ? 'تبديل الحساب (أفراد / شركات)'
                  : 'Switch Account Portal'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenDemoMerchant();
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-dashed border-[#fbbf24]/70 bg-[#f59e0b]/15 px-3 text-[12.5px] font-bold text-[#fde68a] transition-colors hover:bg-[#f59e0b]/25"
          >
            <StoreIcon className="h-7 w-7 shrink-0" />
            <span className="truncate">
              {lang === 'ar' ? 'منشأة تجريبية (للتصميم)' : 'Demo business (design)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-xl p-1.5 text-start transition-colors hover:bg-white/10"
          >
            {profile.avatarUrl && !avatarFailed ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-9 w-9 shrink-0 rounded-full border border-white/30 object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e8f5ee] text-sm font-bold text-[#0f5132]">
                {initial}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold text-white">
                  {portalSession?.fullName || profile.name}
                </span>
                <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-[#a7f3d0]">
                  {portalSession?.isGuest ? t.header.guestLabel : t.header.roleConsumer}
                </span>
              </span>
              <span className="block truncate text-[11px] text-[#bfe3d0]" dir="ltr">
                {maskPhone(portalSession?.phone || profile.phone) || maskEmail(profile.email)}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl text-[12px] font-bold text-[#d8efe2]/90 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>
              {portalSession?.isGuest
                ? lang === 'ar'
                  ? 'العودة لشاشة الدخول'
                  : 'Back to Login'
                : t.nav.logout}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
