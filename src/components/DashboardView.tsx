import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  LogIn,
  Megaphone,
  QrCode,
  ScanBarcode,
  Settings,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type {
  Claim,
  DashboardStats,
  PortalRole,
  PortalSession,
  Warranty,
  WarrantyStatusInfo,
} from '../types/warranty';
import { CLAIM_STATUS_META } from '../utils/warrantyLogic';
import { WarrantyCard } from './WarrantyCard';
import { useLanguage } from '../i18n';

interface DashboardViewProps {
  stats: DashboardStats;
  recentItems: Array<{ warranty: Warranty; status: WarrantyStatusInfo }>;
  expiringSoonItems: Array<{ warranty: Warranty; status: WarrantyStatusInfo }>;
  recentClaims: Claim[];
  warningThresholdDays: number;
  onOpenScanner: () => void;
  onOpenRights: () => void;
  onViewAllWarranties: () => void;
  onFilterByStatus: (status: 'active' | 'warning' | 'expired') => void;
  onOpenDetails: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onViewAllClaims: () => void;
  onAddNew: () => void;
  portalSession?: PortalSession | null;
  linkedMerchantWarrantiesCount?: number;
  pendingAcceptanceCount?: number;
  activeOffersCount?: number;
  canReturnToMerchant?: boolean;
  onOpenPortal?: (role: PortalRole) => void;
  onReviewIncoming?: (warranty?: Warranty) => void;
  onReturnToMerchant?: () => void;
  onOpenOffers?: () => void;
  onOpenConsumerQR?: () => void;
  syncCard?: React.ReactNode;
  userName?: string;
  alertsCount?: number;
  onOpenNotifications?: () => void;
  onOpenRedeemTransfer?: () => void;
  onOpenSettings?: () => void;
}

export function DashboardView({
  stats,
  recentItems,
  expiringSoonItems,
  recentClaims,
  warningThresholdDays,
  onOpenScanner,
  onViewAllWarranties,
  onFilterByStatus,
  onOpenDetails,
  onStartClaim,
  onViewAllClaims,
  onAddNew,
  portalSession,
  linkedMerchantWarrantiesCount = 0,
  pendingAcceptanceCount = 0,
  activeOffersCount = 0,
  canReturnToMerchant = false,
  onOpenPortal,
  onReviewIncoming,
  onReturnToMerchant,
  onOpenOffers,
  onOpenConsumerQR,
  syncCard,
  userName,
  alertsCount = 0,
  onOpenNotifications,
  onOpenRedeemTransfer,
  onOpenSettings,
}: DashboardViewProps) {
  const {
    t,
    lang,
    isRTL,
    formatDate,
    formatRemaining,
    formatSAR,
    formatCategory,
    formatClaimStatus,
    formatClaimType,
  } = useLanguage();

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const firstName = (userName || '').trim().split(/\s+/)[0];
  const greetingName = firstName || (lang === 'ar' ? 'بك' : 'there');
  const ChevronIcon = isRTL ? ChevronLeft : ChevronRight;

  const statCards = [
    {
      label: lang === 'ar' ? 'كل الضمانات' : 'All warranties',
      value: stats.total,
      onClick: onViewAllWarranties,
      cardClass: 'border-[#cfe6d8] bg-gradient-to-b from-[#eef8f2] to-[#e2f2e9]',
      valueClass: 'text-[#0D5C34]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-11 w-11" fill="none" strokeWidth={2} aria-hidden="true">
          <path d="M14 6h16l8 8v28H14z" fill="#fff" stroke="#0D5C34" strokeLinejoin="round" />
          <path d="M30 6v8h8" stroke="#0D5C34" strokeLinejoin="round" />
          <path d="M19 20h12M19 26h12M19 32h7" stroke="#10B981" strokeLinecap="round" />
          <circle cx="34" cy="36" r="7" fill="#10B981" stroke="#fff" />
          <path d="m31 36 2.2 2.2L37.5 34" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      label: lang === 'ar' ? 'سارية' : 'Active',
      value: stats.active,
      onClick: () => onFilterByStatus('active'),
      cardClass: 'border-[#bfe9d8] bg-gradient-to-b from-[#e9fbf3] to-[#d9f5e8]',
      valueClass: 'text-[#0a7a55]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-11 w-11" fill="none" strokeWidth={2} aria-hidden="true">
          <path d="M24 4 40 10v13c0 10-6.8 17.4-16 21C14.8 40.4 8 33 8 23V10z" fill="#10B981" stroke="#0D5C34" strokeLinejoin="round" />
          <path d="m16.5 24 5.5 5.5L32.5 18" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      label: lang === 'ar' ? 'ينتهي قريباً' : 'Expiring soon',
      value: stats.warning,
      onClick: () => onFilterByStatus('warning'),
      cardClass: 'border-[#f3ddba] bg-gradient-to-b from-[#fff8ec] to-[#fdf0d7]',
      valueClass: 'text-[#d97706]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-11 w-11" fill="none" strokeWidth={2} aria-hidden="true">
          <path d="M24 4 40 10v13c0 10-6.8 17.4-16 21C14.8 40.4 8 33 8 23V10z" fill="#fbbf24" stroke="#b45309" strokeLinejoin="round" />
          <circle cx="24" cy="23" r="9" fill="#fffbeb" stroke="#b45309" />
          <path d="M24 17v6l4.5 3" stroke="#b45309" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ];

  const menuItems = [
    {
      title: lang === 'ar' ? 'ضماناتي' : 'My warranties',
      desc: lang === 'ar' ? 'عرض ومتابعة كافة الضمانات' : 'View and track all warranties',
      onClick: onViewAllWarranties,
      iconBg: 'bg-[#e8f5ee]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" strokeWidth={2} aria-hidden="true">
          <path d="M24 4 40 10v13c0 10-6.8 17.4-16 21C14.8 40.4 8 33 8 23V10z" fill="#0D5C34" stroke="#d4a017" strokeLinejoin="round" />
          <path d="m16.5 24 5.5 5.5L32.5 18" stroke="#fbbf24" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      title: lang === 'ar' ? 'التنبيهات' : 'Notifications',
      desc: lang === 'ar' ? 'مواعيد انتهاء الصلاحية والمستندات' : 'Expiry dates and documents',
      onClick: onOpenNotifications,
      iconBg: 'bg-[#e6f7f0]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" strokeWidth={2} aria-hidden="true">
          <path d="M24 6a4 4 0 0 1 4 4c6 1.6 9 6 9 12v7l3 6H8l3-6v-7c0-6 3-10.4 9-12a4 4 0 0 1 4-4z" fill="#10B981" stroke="#0D5C34" strokeLinejoin="round" />
          <path d="M20 40a4.5 4.5 0 0 0 8 0" stroke="#0D5C34" strokeLinecap="round" />
          <circle cx="37" cy="11" r="4" fill="#f59e0b" stroke="#fff" />
        </svg>
      ),
    },
    {
      title: lang === 'ar' ? 'استلام ضمان منقول' : 'Receive transferred warranty',
      desc: lang === 'ar' ? 'إضافة ضمان محول من مستخدم آخر' : 'Add a warranty transferred from another user',
      onClick: onOpenRedeemTransfer,
      iconBg: 'bg-[#e8f5ee]',
      icon: (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" stroke="#0D5C34" strokeWidth={2.4} aria-hidden="true">
          <path d="M10 17h24m0 0-6-6m6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 33H14m0 0 6-6m-6 6 6 6" stroke="#10B981" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      title: lang === 'ar' ? 'الإعدادات' : 'Settings',
      desc: lang === 'ar' ? 'الحساب، التنبيهات والأمان' : 'Account, notifications and security',
      onClick: onOpenSettings,
      iconBg: 'bg-[#eef3f0]',
      icon: <Settings className="h-9 w-9 text-[#0D5C34]" strokeWidth={1.9} />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + greeting (approved design) */}
      <section className="px-0.5 pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#dcebe2] bg-white p-1 shadow-sm">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt={lang === 'ar' ? 'ضماني الذكي' : 'Smart Dhamani'}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="truncate text-[21px] font-extrabold tracking-tight text-[#0D5C34] sm:text-[23px]">
              {lang === 'ar' ? 'ضماني الذكي' : 'Smart Dhamani'}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={lang === 'ar' ? 'التنبيهات' : 'Notifications'}
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-[#0D5C34] transition-colors hover:bg-[#e8f5ee]"
          >
            <Bell className="icon-bell h-6 w-6" strokeWidth={2} />
            {alertsCount > 0 && (
              <span className="absolute end-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-[#f4faf6] bg-[#f59e0b]" />
            )}
          </button>
        </div>

        <h2 className="mt-5 text-[30px] font-extrabold leading-tight tracking-tight text-[#0D5C34] sm:text-[34px]">
          {lang === 'ar' ? `أهلاً بك، ${greetingName} 👋` : `Welcome, ${greetingName} 👋`}
        </h2>
        <p className="mt-1.5 text-[15px] font-medium text-[#456655]">
          {lang === 'ar' ? 'ضماناتك محفوظة ومرتبة' : 'Your warranties are saved and organized'}
        </p>
        <p className="mt-0.5 text-[13px] text-[#6c8276]">
          {lang === 'ar' ? 'آخر تحديث: اليوم' : 'Last updated: today'}
        </p>
      </section>

      {/* Stat cards */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4" aria-label={lang === 'ar' ? 'إحصائيات الضمانات' : 'Warranty statistics'}>
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className={`group flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-2 py-4 text-center shadow-sm transition-transform hover:-translate-y-0.5 active:scale-[.98] sm:py-5 ${card.cardClass}`}
          >
            <span className="icon-3d grid place-items-center rounded-2xl bg-white/45 p-1">{card.icon}</span>
            <span className={`text-[30px] font-extrabold leading-none tabular-nums sm:text-[34px] ${card.valueClass}`}>
              {card.value}
            </span>
            <span className="max-w-full truncate text-[12.5px] font-bold text-[#33523f] sm:text-[13.5px]">
              {card.label}
            </span>
          </button>
        ))}
      </section>

      {/* Main menu list */}
      <nav
        aria-label={lang === 'ar' ? 'القائمة الرئيسية' : 'Main menu'}
        className="overflow-hidden rounded-2xl border border-[#e3efe8] bg-white shadow-sm"
      >
        {menuItems.map((item, index) => (
          <button
            key={item.title}
            type="button"
            onClick={item.onClick}
            className={`flex w-full items-center gap-3.5 px-4 py-4 text-start transition-colors hover:bg-[#f4faf6] sm:px-5 ${
              index > 0 ? 'border-t border-[#edf4ef]' : ''
            }`}
          >
            <span className={`icon-3d grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-white/70 to-transparent ${item.iconBg}`}>
              {item.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16.5px] font-extrabold text-[#123526] sm:text-[17.5px]">
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-[13px] text-[#5d786a] sm:text-[13.5px]">
                {item.desc}
              </span>
            </span>
            <ChevronIcon className="h-5 w-5 shrink-0 text-[#8aa998]" strokeWidth={2.2} />
          </button>
        ))}
      </nav>

      {/* Primary scan action */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onOpenScanner}
          className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-l from-[#0D5C34] to-[#10B981] px-5 text-[18px] font-extrabold text-white shadow-[0_8px_20px_rgba(13,92,52,0.28)] transition hover:opacity-95 active:scale-[.99]"
        >
          <svg viewBox="0 0 48 48" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.6} aria-hidden="true">
            <path d="M8 18V10a2 2 0 0 1 2-2h8M30 8h8a2 2 0 0 1 2 2v8M40 30v8a2 2 0 0 1-2 2h-8M18 40h-8a2 2 0 0 1-2-2v-8" strokeLinecap="round" />
            <path d="M17 17v14M23 17v14M29 17v14M34 17v14" strokeLinecap="round" />
          </svg>
          <span>{lang === 'ar' ? 'مسح فاتورة' : 'Scan invoice'}</span>
        </button>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#c8dfd1] bg-white px-4 text-[14px] font-bold text-[#0D5C34] hover:bg-[#e8f5ee]"
          >
            <ScanBarcode className="h-5 w-5 text-[#10B981]" strokeWidth={2} />
            <span>{t.nav.add}</span>
          </button>
          {onOpenConsumerQR && (
            <button
              type="button"
              onClick={onOpenConsumerQR}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#c8dfd1] bg-white px-4 text-[14px] font-bold text-[#0D5C34] hover:bg-[#e8f5ee]"
            >
              <QrCode className="h-5 w-5 text-[#10B981]" strokeWidth={2} />
              <span>{lang === 'ar' ? 'رمزي الشخصي' : 'My Warranty QR'}</span>
            </button>
          )}
        </div>
      </div>

      {syncCard}
      {/* Guest Portal Banner */}
      {onOpenPortal && (!portalSession || portalSession.isGuest) && (
        <section className="dhamani-card flex flex-col justify-between gap-3 border border-[#cce3d5] bg-[#eef8f2] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f5132] text-white">
              <LogIn className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f5132]">
                {lang === 'ar' ? 'أنت تتصفح التطبيق كزائر' : 'You are browsing as a guest'}
              </h2>
              <p className="text-[12px] text-[#456655]">
                {lang === 'ar'
                  ? 'سجّل دخولك كأفراد لربط ضماناتك أو ادخل من بوابة الشركات.'
                  : 'Sign in as an Individual to link warranties or enter the Business Portal.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPortal('consumer')}
              className="min-h-[40px] rounded-xl bg-[#198754] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#146c43]"
            >
              {t.auth.consumerTab}
            </button>
            <button
              type="button"
              onClick={() => onOpenPortal('merchant')}
              className="min-h-[40px] rounded-xl border border-[#0f5132]/25 bg-white px-3.5 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              {t.header.roleMerchant}
            </button>
          </div>
        </section>
      )}

      {onOpenPortal && portalSession && !portalSession.isGuest && linkedMerchantWarrantiesCount > 0 && (
        <section
          className={`dhamani-card flex flex-wrap items-center justify-between gap-3 border px-4 py-3.5 sm:px-5 ${
            pendingAcceptanceCount > 0
              ? 'border-[#e8c38e] bg-[#fffaf2]'
              : 'border-[#b7dcc6] bg-[#eef8f2]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5 text-[13px] font-bold text-[#0f5132] sm:items-center">
            {pendingAcceptanceCount > 0 ? (
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#c96f18] sm:mt-0" />
            ) : (
              <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#198754] sm:mt-0" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {lang === 'ar'
                  ? `لديك ${linkedMerchantWarrantiesCount} ضمان رقمي صادر من المتاجر ومرتبط برقمك ${portalSession.phone}`
                  : `You have ${linkedMerchantWarrantiesCount} digital warranties linked to ${portalSession.phone}`}
              </span>
              {pendingAcceptanceCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0d9] px-2.5 py-0.5 text-[11px] font-extrabold text-[#a5560e]">
                  <Clock className="h-3 w-3" />
                  <span>
                    {lang === 'ar'
                      ? `بانتظار القبول (${pendingAcceptanceCount})`
                      : `Pending Acceptance (${pendingAcceptanceCount})`}
                  </span>
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onReviewIncoming && pendingAcceptanceCount > 0 && (
              <button
                type="button"
                onClick={() => onReviewIncoming()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0f5132] px-3.5 text-[12.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#0b3e26]"
              >
                <ShieldCheck className="h-4 w-4 text-[#8fe4b8]" />
                <span>{lang === 'ar' ? 'مراجعة وقبول' : 'Review & Accept'}</span>
              </button>
            )}
            {canReturnToMerchant && onReturnToMerchant ? (
              <button
                type="button"
                onClick={onReturnToMerchant}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
              >
                <Store className="h-3.5 w-3.5 text-[#198754]" />
                <span>{lang === 'ar' ? 'رجوع للتاجر' : 'Back to Merchant'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPortal('merchant')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
              >
                <Store className="h-3.5 w-3.5 text-[#198754]" />
                <span>{t.header.roleMerchant}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Active Offers */}
      {onOpenOffers && activeOffersCount > 0 && (
        <section className="dhamani-card flex flex-wrap items-center justify-between gap-3 border border-[#c7e4d3] bg-[#f1faf5] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f5132] text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f5132]">
                {lang === 'ar'
                  ? `لديك ${activeOffersCount} عروض حصرية من المتاجر المعتمدة`
                  : `${activeOffersCount} exclusive offers from verified stores`}
              </h2>
              <p className="text-[12px] text-[#4c6f5c]">{t.offers.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenOffers}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#198754] px-4 text-[12.5px] font-bold text-white hover:bg-[#146c43]"
          >
            <span>{t.nav.offers}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </button>
        </section>
      )}

      {/* Expiring soon strip */}
      {expiringSoonItems.length > 0 && (
        <section className="dhamani-card flex flex-col justify-between gap-3 border border-[#f2d4ad] bg-[#fffaf2] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff0d9] text-[#e88b32]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-bold text-[#8a4508]">
                {t.dashboard.upcomingTitle} ({expiringSoonItems.length})
              </h2>
              <p className="mt-0.5 break-words text-[12px] leading-relaxed text-[#9b5614] sm:text-[13px]">
                {expiringSoonItems[0].warranty.product} —{' '}
                <span className="font-bold tabular-nums">
                  {formatRemaining(expiringSoonItems[0].status)}
                </span>{' '}
                ({formatDate(expiringSoonItems[0].status.endDate)})
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenDetails(expiringSoonItems[0].warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#e6be8c] bg-white px-3.5 text-[12px] font-bold text-[#8a4508] hover:bg-[#fff4e6]"
            >
              {t.warranties.viewDetails}
            </button>
            <button
              type="button"
              onClick={() => onStartClaim(expiringSoonItems[0].warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-xl bg-[#e88b32] px-4 text-[12px] font-bold text-white hover:bg-[#cf7520]"
            >
              {t.warranties.createClaim}
            </button>
          </div>
        </section>
      )}

      {/* Recent warranties */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4 px-1">
          <h2 className="text-[17px] font-extrabold text-[#0f5132]">{t.dashboard.recentTitle}</h2>
          <button
            type="button"
            onClick={onViewAllWarranties}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
          >
            <span>{t.dashboard.viewAll}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="dhamani-card flex flex-col items-center justify-center border border-[#e3efe8] bg-white px-6 py-14 text-center">
            <ShieldCheck className="mb-3 h-10 w-10 text-[#8aa998]" />
            <h3 className="text-[15px] font-bold text-[#0f5132]">{t.dashboard.emptyWarranties}</h3>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[44px] rounded-xl bg-[#198754] px-5 text-[13px] font-bold text-white hover:bg-[#146c43]"
              >
                {t.nav.scan}
              </button>
              <button
                type="button"
                onClick={onAddNew}
                className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-5 text-[13px] font-bold text-[#0f5132] hover:bg-[#f4faf6]"
              >
                {t.nav.add}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentItems.map(({ warranty, status }) => (
              <WarrantyCard
                key={warranty.id}
                warranty={warranty}
                status={status}
                onOpenDetails={onOpenDetails}
                onStartClaim={onStartClaim}
                onReviewIncoming={onReviewIncoming ? (w) => onReviewIncoming(w) : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom insights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-5">
          <h2 className="text-[15px] font-extrabold text-[#0f5132]">{t.dashboard.categoryTitle}</h2>
          <ul className="mt-5 space-y-4">
            {stats.categoryBreakdown.map((entry) => (
              <li key={entry.category}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-bold text-[#0f2e20]">{formatCategory(entry.category)}</span>
                  <span className="tabular-nums text-[#5d786a]">
                    {entry.count} · {formatSAR(entry.value)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#e8f2ec]">
                  <div
                    className="h-full rounded-full bg-[#198754]"
                    style={{ width: `${Math.max(4, entry.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[15px] font-extrabold text-[#0f5132]">{t.claims.title}</h2>
            <button
              type="button"
              onClick={onViewAllClaims}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-[12px] font-bold text-[#198754] hover:bg-[#e8f5ee]"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentClaims.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <FileText className="mb-2 h-8 w-8 text-[#8aa998]" />
              <p className="text-[13px] text-[#5d786a]">{t.claims.empty}</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#e8f2ec]">
              {recentClaims.slice(0, 4).map((claim) => {
                const st = CLAIM_STATUS_META[claim.status] ?? CLAIM_STATUS_META.under_review;
                return (
                  <li key={claim.id} className="flex items-start justify-between gap-4 py-3.5 first:pt-2 last:pb-1">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate text-[14px] font-bold text-[#0f5132]">
                          {claim.warrantyProduct}
                        </span>
                        <span className="font-mono text-[11px] text-[#5d786a]" dir="ltr">
                          {claim.refNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#5d786a]">
                        {formatClaimType(claim.type)} · {claim.store} · {formatDate(claim.createdAt)}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[12px] font-bold ${st.colorClass}`}>
                      {formatClaimStatus(claim.status)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
