import { useState } from 'react';
import {
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  PlusCircle,
  Scale,
  ScanLine,
  Settings,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import type { NavView, PortalSession, UserProfile } from '../types/warranty';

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
  onLogout,
  portalSession,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'لوحة المعلومات', icon: LayoutDashboard },
    { id: 'scan', label: 'مسح الفاتورة والباركود', icon: ScanLine },
    { id: 'warranties', label: 'ضماناتي', icon: ShieldCheck, count: warrantiesCount },
    { id: 'add', label: 'إضافة ضمان', icon: PlusCircle },
    { id: 'claims', label: 'المطالبات', icon: FileText, count: openClaimsCount || undefined },
    { id: 'offers', label: 'عروض المتاجر', icon: Megaphone, count: activeOffersCount || undefined },
    { id: 'rights', label: 'اعرف حقك', icon: Scale },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  const handleSelect = (view: NavView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const initial = profile.name.trim().charAt(0) || 'م';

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
        aria-label="التنقل الرئيسي"
        className={`no-print fixed inset-y-0 right-0 z-40 flex w-[262px] flex-col bg-[#0f5132] text-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
      >
        <div className="px-4 pb-5 pt-5">
          <div className="relative">
            <button
              type="button"
              onClick={() => handleSelect('dashboard')}
              aria-label="العودة إلى لوحة المعلومات — ضماني الذكي | Smart Dhamani"
              className="flex w-full flex-col items-center justify-center rounded-2xl bg-white px-4 py-3 shadow-sm transition-transform hover:scale-[1.01] focus-visible:outline-white"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo-full-trimmed.png`}
                alt="شعار ضماني الذكي | Smart Dhamani"
                className="h-[92px] w-auto object-contain"
              />
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة الجانبية"
              className="absolute top-2 left-2 grid h-9 w-9 place-items-center rounded-xl text-[#0f5132]/75 hover:bg-[#e8f5ee] hover:text-[#0f5132] lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-right text-[14px] transition-colors ${
                  isActive
                    ? 'bg-white font-bold text-[#0f5132]'
                    : 'font-medium text-[#d8efe2] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-[#198754]' : ''
                    }`}
                  />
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
            <Store className="h-4 w-4 shrink-0 text-[#a7f3d0]" />
            <span className="truncate">
              {!portalSession || portalSession.isGuest
                ? 'تسجيل الدخول (أفراد / شركات)'
                : 'تبديل الحساب (أفراد / شركات)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-xl p-1.5 text-right transition-colors hover:bg-white/10"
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
                  {portalSession?.isGuest ? 'زائر' : 'أفراد'}
                </span>
              </span>
              <span className="block truncate text-[11px] text-[#bfe3d0]" dir="ltr">
                {portalSession?.phone || profile.phone || profile.email}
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
            <span>{portalSession?.isGuest ? 'العودة لشاشة الدخول' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
