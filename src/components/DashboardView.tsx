import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  LogIn,
  Megaphone,
  QrCode,
  RefreshCw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Store,
  Wallet,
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
import {
  ActiveShieldIcon,
  AllWarrantiesIcon,
  ExpiredIcon,
  ExpiringSoonIcon,
  MyWarrantiesIcon,
  NotificationsIcon,
  ScanInvoiceIcon,
  SettingsGearIcon,
  TransferIcon,
} from './AppIcons';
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
  onFilterByStatus: (status: 'active' | 'warning' | 'expired' | 'transferred') => void;
  onOpenDetails: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onViewAllClaims: () => void;
  onAddNew: () => void;
  portalSession?: PortalSession | null;
  linkedMerchantWarrantiesCount?: number;
  pendingAcceptanceCount?: number;
  pendingStoreName?: string;
  newFromStoreCount?: number;
  newFromStoreNames?: string;
  /** «قيمة المشتريات»: detailed purchase-value breakdown across visible warranties. */
  purchaseDetails?: import('../utils/purchaseTotals').PurchaseDetails;
  onAcknowledgeStoreArrivals?: () => void;
  onOpenDevicePage?: (warranty: Warranty) => void;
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
  syncing?: boolean;
  syncLabel?: string | null;
  onRefresh?: () => void;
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
  pendingStoreName,
  newFromStoreCount = 0,
  newFromStoreNames,
  purchaseDetails,
  onAcknowledgeStoreArrivals,
  onOpenDevicePage,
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
  syncing = false,
  syncLabel = null,
  onRefresh,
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

  // Collapsed by default on entry (Hassan's rule for all collapsible cards):
  // header shows title + total; details open on tap.
  const [purchaseExpanded, setPurchaseExpanded] = useState(false);

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const firstName = (userName || '').trim().split(/\s+/)[0];
  const greetingName = firstName || (lang === 'ar' ? 'بك' : 'there');
  const ChevronIcon = isRTL ? ChevronLeft : ChevronRight;

  const statCards = [
    {
      label: lang === 'ar' ? 'كل الضمانات' : 'All warranties',
      value: stats.total,
      onClick: onViewAllWarranties,
      cardClass: 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#0a7a55]',
      spanClass: 'col-span-2',
      icon: (
        <AllWarrantiesIcon className="h-12 w-12" />
      ),
    },
    {
      label: lang === 'ar' ? 'سارية' : 'Active',
      value: stats.active,
      onClick: () => onFilterByStatus('active'),
      cardClass: 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#0a7a55]',
      spanClass: 'col-span-2',
      icon: (
        <ActiveShieldIcon className="h-12 w-12" />
      ),
    },
    {
      label: lang === 'ar' ? 'ينتهي قريباً' : 'Expiring soon',
      value: stats.warning,
      onClick: () => onFilterByStatus('warning'),
      cardClass: 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#d4a63a]',
      spanClass: 'col-span-2',
      icon: (
        <ExpiringSoonIcon className="h-12 w-12" />
      ),
    },
    {
      label: lang === 'ar' ? 'منقولة' : 'Transferred',
      value: stats.transferred,
      onClick: () => onFilterByStatus('transferred'),
      cardClass: 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#0a7a55]',
      spanClass: 'col-span-2',
      icon: (
        <TransferIcon className="h-12 w-12" />
      ),
    },
    {
      label: lang === 'ar' ? 'بانتظار القبول' : 'Pending acceptance',
      value: pendingAcceptanceCount,
      onClick: () => onReviewIncoming?.(),
      cardClass: pendingAcceptanceCount > 0 ? 'border-[#e8c38e] bg-[#fffaf2]' : 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#c96f18]',
      spanClass: 'col-span-2',
      icon: (
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#fff0d9] text-[#c96f18]"><Clock className="h-7 w-7" strokeWidth={2.2} /></span>
      ),
    },
    {
      label: lang === 'ar' ? 'منتهية' : 'Expired',
      value: stats.expired,
      onClick: () => onFilterByStatus('expired'),
      cardClass: 'border-[#E2EFE8] bg-[#FFFFFF]',
      valueClass: 'text-[#c84b4b]',
      spanClass: 'col-span-2',
      icon: (
        <ExpiredIcon className="h-12 w-12" />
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
        <MyWarrantiesIcon className="h-11 w-11" />
      ),
    },
    {
      title: lang === 'ar' ? 'التنبيهات' : 'Notifications',
      desc: lang === 'ar' ? 'مواعيد انتهاء الصلاحية والمستندات' : 'Expiry dates and documents',
      onClick: onOpenNotifications,
      iconBg: 'bg-[#e6f7f0]',
      icon: (
        <NotificationsIcon className="h-11 w-11" />
      ),
    },
    {
      title: lang === 'ar' ? 'استلام ضمان منقول' : 'Receive transferred warranty',
      desc: lang === 'ar' ? 'إضافة ضمان محول من مستخدم آخر' : 'Add a warranty transferred from another user',
      onClick: onOpenRedeemTransfer,
      iconBg: 'bg-[#e8f5ee]',
      icon: (
        <TransferIcon className="h-11 w-11" />
      ),
    },
    {
      title: lang === 'ar' ? 'الإعدادات' : 'Settings',
      desc: lang === 'ar' ? 'الحساب، التنبيهات والأمان' : 'Account, notifications and security',
      onClick: onOpenSettings,
      iconBg: 'bg-[#eef3f0]',
      icon: <SettingsGearIcon className="h-11 w-11" />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + greeting (approved design) */}
      <section className="px-0.5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#dcebe2] bg-white p-1 shadow-sm">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt={lang === 'ar' ? 'ضماني الذكي' : 'Smart Dhamani'}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="truncate text-[21px] font-extrabold tracking-tight text-[#0f4c2c] sm:text-[23px]">
              {lang === 'ar' ? 'ضماني الذكي' : 'Smart Dhamani'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={syncing}
              aria-label={lang === 'ar' ? 'تحديث' : 'Refresh'}
              title={syncLabel ?? (lang === 'ar' ? 'تحديث' : 'Refresh')}
              className="flex h-10 items-center gap-1.5 rounded-2xl border border-[#dcebe2] bg-white px-2.5 min-[431px]:h-11 min-[431px]:px-3 text-[12px] font-extrabold text-[#0f4c2c] shadow-sm transition-colors hover:bg-[#e8f5ee] disabled:cursor-wait disabled:opacity-70"
            >
              <RefreshCw className={`h-[18px] w-[18px] ${syncing ? 'animate-spin' : ''}`} />
              <span className="max-[430px]:hidden">{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={lang === 'ar' ? 'التنبيهات' : 'Notifications'}
            className="relative grid h-10 w-10 shrink-0 min-[431px]:h-11 min-[431px]:w-11 place-items-center rounded-2xl text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee]"
          >
            <span className="icon-bell block"><NotificationsIcon className="h-8 w-8 min-[431px]:h-9 min-[431px]:w-9" /></span>
            {alertsCount > 0 && (
              <span className="absolute end-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-[#f4f7f5] bg-[#f59e0b]" />
            )}
          </button>
          </div>
        </div>
        {syncLabel && (
          <p className="mt-1 text-end text-[11px] font-bold text-[#6c8276]" aria-live="polite">{syncLabel}</p>
        )}

        <h2 className="mt-5 text-[30px] font-extrabold leading-tight tracking-tight text-[#0f4c2c] sm:text-[34px]">
          {lang === 'ar' ? `أهلاً بك، ${greetingName}` : `Welcome, ${greetingName}`}
        </h2>
        <p className="mt-1.5 text-[15px] font-medium text-[#456655]">
          {lang === 'ar' ? 'ضماناتك محفوظة ومرتبة' : 'Your warranties are saved and organized'}
        </p>
        <p className="mt-0.5 text-[13px] text-[#6c8276]">
          {lang === 'ar' ? 'آخر تحديث: اليوم' : 'Last updated: today'}
        </p>
      </section>

      {/* Stat cards */}
      <section className="grid grid-cols-6 gap-2 min-[431px]:gap-2.5 sm:gap-4" aria-label={lang === 'ar' ? 'إحصائيات الضمانات' : 'Warranty statistics'}>
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className={`group flex min-w-0 flex-col items-center gap-0.5 rounded-2xl border px-1 py-3 min-[431px]:gap-1 min-[431px]:px-2 min-[431px]:py-4 text-center shadow-sm transition-transform hover:-translate-y-0.5 active:scale-[.98] sm:py-5 ${card.spanClass} ${card.cardClass}`}
          >
            <span className="icon-3d grid place-items-center rounded-2xl bg-white/45 p-1">{card.icon}</span>
            <span className={`text-[30px] font-extrabold leading-none tabular-nums sm:text-[34px] ${card.valueClass}`}>
              {card.value}
            </span>
            <span className="max-w-full text-center text-[11px] font-bold leading-tight min-[431px]:truncate min-[431px]:text-[12.5px] text-[#33523f] sm:text-[13.5px]">
              {card.label}
            </span>
          </button>
        ))}
      </section>

      {/* قيمة المشتريات — detailed purchase-value card (collapsible, closed
          by default on entry): corrected total, counted warranties, average,
          this month, largest purchase, and exclusions split by reason. */}
      {purchaseDetails && (
        <section
          aria-label={lang === 'ar' ? 'قيمة المشتريات' : 'Purchase value'}
          className="rounded-2xl border border-[#d9c98a] bg-gradient-to-b from-[#fdf9ec] to-[#f7efce] px-4 py-3.5 shadow-sm min-[431px]:px-5 min-[431px]:py-4"
        >
          <button
            type="button"
            onClick={() => setPurchaseExpanded((v) => !v)}
            aria-expanded={purchaseExpanded}
            className="flex w-full items-center gap-3 text-start"
          >
            <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0f4c2c] text-[#e9c767]">
              <Wallet className="h-7 w-7" strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-bold leading-tight text-[#6b5a1e]">
                {lang === 'ar' ? 'قيمة المشتريات' : 'Purchase value'}
              </span>
              <span className="block text-[24px] font-extrabold leading-tight tabular-nums text-[#0f4c2c] min-[431px]:text-[27px]">
                {formatSAR(purchaseDetails.total)}
              </span>
            </span>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-[#8a7433] transition-transform ${purchaseExpanded ? 'rotate-180' : ''}`}
              strokeWidth={2.2}
            />
          </button>
          {purchaseExpanded && (
            <div className="mt-3 space-y-1.5 border-t border-[#e4d69a] pt-3 text-[13px] font-medium text-[#4a3f14]">
              <div className="flex items-center justify-between gap-2">
                <span>{lang === 'ar' ? 'عدد الضمانات المحسوبة' : 'Counted warranties'}</span>
                <span className="font-extrabold tabular-nums text-[#0f4c2c]">{purchaseDetails.pricedCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{lang === 'ar' ? 'متوسط قيمة الشراء' : 'Average purchase'}</span>
                <span className="font-extrabold tabular-nums text-[#0f4c2c]">{formatSAR(purchaseDetails.average)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{lang === 'ar' ? 'مشتريات هذا الشهر' : 'This month'}</span>
                <span className="font-extrabold tabular-nums text-[#0f4c2c]">{formatSAR(purchaseDetails.thisMonthTotal)}</span>
              </div>
              {purchaseDetails.largest && (
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    {lang === 'ar' ? 'أكبر عملية شراء' : 'Largest purchase'}
                    <span className="block truncate text-[12px] text-[#8a7433]">
                      {[purchaseDetails.largest.product, purchaseDetails.largest.store].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 font-extrabold tabular-nums text-[#0f4c2c]">
                    {formatSAR(purchaseDetails.largest.value)}
                  </span>
                </div>
              )}
              {purchaseDetails.mergedCount > 0 && (
                <p className="text-[11.5px] leading-tight text-[#8a7433]">
                  {lang === 'ar'
                    ? `إجمالي فاتورة واحدة متعددة الأجهزة حُسب مرة واحدة (${purchaseDetails.mergedCount} ${purchaseDetails.mergedCount === 1 ? 'بطاقة' : 'بطاقات'} مدمجة)`
                    : `A multi-device invoice total was counted once (${purchaseDetails.mergedCount} merged)`}
                </p>
              )}
              {(purchaseDetails.noPriceCount > 0 || purchaseDetails.implausibleCount > 0) && (
                <div className="border-t border-[#e4d69a] pt-2 text-[12px] text-[#8a7433]">
                  <span className="font-bold">{lang === 'ar' ? 'المستبعد من المجموع:' : 'Excluded from the total:'}</span>
                  {purchaseDetails.noPriceCount > 0 && (
                    <span className="block">
                      {lang === 'ar'
                        ? `بدون سعر مسجل: ${purchaseDetails.noPriceCount}`
                        : `No recorded price: ${purchaseDetails.noPriceCount}`}
                    </span>
                  )}
                  {purchaseDetails.implausibleCount > 0 && (
                    <span className="block">
                      {lang === 'ar'
                        ? `قيمة غير منطقية (تتجاوز ${formatSAR(1000000)}): ${purchaseDetails.implausibleCount}`
                        : `Implausible value (over ${formatSAR(1000000)}): ${purchaseDetails.implausibleCount}`}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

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
            className={`flex w-full items-center gap-2.5 px-3 py-3 min-[431px]:gap-3.5 min-[431px]:px-4 min-[431px]:py-4 text-start transition-colors hover:bg-[#f4f7f5] sm:px-5 ${
              index > 0 ? 'border-t border-[#edf4ef]' : ''
            }`}
          >
            <span className={`icon-3d grid h-[44px] w-[44px] shrink-0 min-[431px]:h-[52px] min-[431px]:w-[52px] place-items-center rounded-2xl bg-gradient-to-b from-white/70 to-transparent ${item.iconBg}`}>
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
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl min-[431px]:min-h-[60px] min-[431px]:gap-3 bg-gradient-to-l from-[#0f4c2c] to-[#2d8f56] px-5 text-[18px] font-extrabold text-white shadow-[0_8px_22px_rgba(15,76,44,0.30)] ring-1 ring-[#d4a63a]/60 transition hover:opacity-95 active:scale-[.99]"
        >
          <span className="icon-3d grid h-11 w-11 place-items-center rounded-xl bg-white/90 p-0.5"><ScanInvoiceIcon className="h-10 w-10" /></span>
          <span>{lang === 'ar' ? 'مسح فاتورة' : 'Scan invoice'}</span>
        </button>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex min-h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#c8dfd1] bg-white px-2 text-[13px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee] min-[431px]:gap-2 min-[431px]:px-4 min-[431px]:text-[14px]"
          >
            <ScanBarcode className="h-5 w-5 text-[#2d8f56]" strokeWidth={2} />
            <span>{t.nav.add}</span>
          </button>
          {onOpenConsumerQR && (
            <button
              type="button"
              onClick={onOpenConsumerQR}
              className="inline-flex min-h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#c8dfd1] bg-white px-2 text-[13px] min-[431px]:gap-2 min-[431px]:px-4 min-[431px]:text-[14px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee]"
            >
              <QrCode className="h-5 w-5 text-[#2d8f56]" strokeWidth={2} />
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
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f4c2c] text-white">
              <LogIn className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f4c2c]">
                {lang === 'ar' ? 'أنت تتصفح التطبيق كزائر' : 'You are browsing as a guest'}
              </h2>
              <p className="text-[12px] text-[#456655]">
                {lang === 'ar'
                  ? 'سجّل دخولك كفرد لربط ضماناتك وحفظها بأمان.'
                  : 'Sign in as an individual to link and protect your warranties.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPortal('consumer')}
              className="min-h-[40px] rounded-xl bg-[#1b6b3e] px-3.5 text-[12.5px] font-bold text-white hover:bg-[#155a34]"
            >
              {t.auth.consumerTab}
            </button>
          </div>
        </section>
      )}

      {onOpenPortal && portalSession && !portalSession.isGuest && (linkedMerchantWarrantiesCount > 0 || pendingAcceptanceCount > 0) && (
        <section
          className={`dhamani-card flex flex-wrap items-center justify-between gap-3 border px-4 py-3.5 sm:px-5 ${
            pendingAcceptanceCount > 0
              ? 'border-[#e8c38e] bg-[#fffaf2]'
              : 'border-[#b7dcc6] bg-[#eef8f2]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5 text-[13px] font-bold text-[#0f4c2c] sm:items-center">
            {pendingAcceptanceCount > 0 ? (
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#c96f18] sm:mt-0" />
            ) : (
              <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#1b6b3e] sm:mt-0" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {lang === 'ar'
                  ? (pendingAcceptanceCount > 0 && pendingStoreName ? `لديك ضمان رقمي صادر من ${pendingStoreName} — مراجعة وقبول` : `لديك ${linkedMerchantWarrantiesCount} ضمان رقمي صادر من المتاجر ومرتبط برقمك ${portalSession.phone}`)
                  : (pendingAcceptanceCount > 0 && pendingStoreName ? `You have a digital warranty issued by ${pendingStoreName} — review & accept` : `You have ${linkedMerchantWarrantiesCount} digital warranties linked to ${portalSession.phone}`)}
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0f4c2c] px-3.5 text-[12.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#0b3e26]"
              >
                <ShieldCheck className="h-4 w-4 text-[#8fe4b8]" />
                <span>{lang === 'ar' ? 'مراجعة وقبول' : 'Review & Accept'}</span>
              </button>
            )}
            {canReturnToMerchant && onReturnToMerchant ? (
              <button
                type="button"
                onClick={onReturnToMerchant}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee]"
              >
                <Store className="h-3.5 w-3.5 text-[#1b6b3e]" />
                <span>{lang === 'ar' ? 'رجوع للتاجر' : 'Back to Merchant'}</span>
              </button>
            ) : null}
          </div>
        </section>
      )}

      {/* v115: new arrivals from stores */}
      {newFromStoreCount > 0 && (
        <section className="dhamani-card flex flex-wrap items-center justify-between gap-3 border border-[#d4a63a]/70 bg-[#fffaf2] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#a5560e] text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-extrabold text-[#8a6508]">
                {lang === 'ar'
                  ? `وصل جديد من متجر (${newFromStoreCount})`
                  : `New from a store (${newFromStoreCount})`}
              </h2>
              <p className="break-words text-[12px] font-medium text-[#6b5410]">
                {lang === 'ar'
                  ? `ضمانات/فواتير جديدة وصلتك من ${newFromStoreNames || 'متاجر مسجلة'} وانحفظت في ضماناتك.`
                  : `New warranties/invoices arrived from ${newFromStoreNames || 'registered stores'} and were saved to your warranties.`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onViewAllWarranties}
              className="inline-flex min-h-[38px] items-center rounded-xl bg-[#0f4c2c] px-3.5 text-[12.5px] font-extrabold text-white hover:bg-[#0b3e26]"
            >
              {lang === 'ar' ? 'عرض ضماناتي' : 'View my warranties'}
            </button>
            {onAcknowledgeStoreArrivals && (
              <button
                type="button"
                onClick={onAcknowledgeStoreArrivals}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-[#d4a63a]/70 bg-white px-3 text-[12px] font-bold text-[#8a6508] hover:bg-[#fff3d9]"
              >
                {lang === 'ar' ? 'تم الاطلاع' : 'Got it'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Active Offers */}
      {onOpenOffers && activeOffersCount > 0 && (
        <section className="dhamani-card flex flex-wrap items-center justify-between gap-3 border border-[#c7e4d3] bg-[#f1faf5] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f4c2c] text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f4c2c]">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1b6b3e] px-4 text-[12.5px] font-bold text-white hover:bg-[#155a34]"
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
          <h2 className="text-[17px] font-extrabold text-[#0f4c2c]">{t.dashboard.recentTitle}</h2>
          <button
            type="button"
            onClick={onViewAllWarranties}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee]"
          >
            <span>{t.dashboard.viewAll}</span>
            <ArrowIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="dhamani-card flex flex-col items-center justify-center border border-[#e3efe8] bg-white px-6 py-14 text-center">
            <ShieldCheck className="mb-3 h-10 w-10 text-[#8aa998]" />
            <h3 className="text-[15px] font-bold text-[#0f4c2c]">{t.dashboard.emptyWarranties}</h3>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[44px] rounded-xl bg-[#1b6b3e] px-5 text-[13px] font-bold text-white hover:bg-[#155a34]"
              >
                {t.nav.scan}
              </button>
              <button
                type="button"
                onClick={onAddNew}
                className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-5 text-[13px] font-bold text-[#0f4c2c] hover:bg-[#f4f7f5]"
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
                onOpenDevicePage={onOpenDevicePage}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom insights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-5">
          <h2 className="text-[15px] font-extrabold text-[#0f4c2c]">{t.dashboard.categoryTitle}</h2>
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
                    className="h-full rounded-full bg-[#1b6b3e]"
                    style={{ width: `${Math.max(4, entry.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[15px] font-extrabold text-[#0f4c2c]">{t.claims.title}</h2>
            <button
              type="button"
              onClick={onViewAllClaims}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-[12px] font-bold text-[#1b6b3e] hover:bg-[#e8f5ee]"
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
                        <span className="truncate text-[14px] font-bold text-[#0f4c2c]">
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
