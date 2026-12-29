import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  LogOut,
  Menu,
  Phone,
  ShieldCheck,
  Tag,
  User,
  X,
} from 'lucide-react';
import {
  ActiveShieldIcon,
  AddWarrantyIcon,
  BranchesIcon,
  ClaimsIcon,
  CustomersIcon,
  DashboardGridIcon,
  MyWarrantiesIcon,
  OffersIcon,
  SettingsGearIcon,
  StoreIcon,
  TransferIcon,
  WalletIcon,
} from './AppIcons';
import type {
  Claim,
  ClaimStatusKey,
  InvoiceLifecycleStatus,
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  PortalSession,
  SecurityAlertEvent,
  Warranty,
} from '../types/warranty';
import {
  CLAIM_STATUS_META,
  getWarrantyStatus,
} from '../utils/warrantyLogic';
import { LanguageToggleButton, useLanguage } from '../i18n';
import { maskPhone } from '../utils/warrantyLogic';
import { formatTransferDateTime } from '../utils/transferTime';
import { RefreshCw } from 'lucide-react';
import { MerchantWarrantiesTab } from './merchant/MerchantWarrantiesTab';
import { MerchantOffersTab } from './merchant/MerchantOffersTab';
import { MerchantCustomersTab } from './merchant/MerchantCustomersTab';
import { MerchantBranchesTab } from './merchant/MerchantBranchesTab';
import { MerchantSettingsTab } from './merchant/MerchantSettingsTab';
import { AppUpdateMenuItem } from './AppUpdateMenuItem';
import { SmartWarrantyQrIssuer } from './SmartWarrantyQrIssuer';

interface MerchantPortalViewProps {
  session: PortalSession;
  warranties: Warranty[];
  claims: Claim[];
  offers: MerchantOffer[];
  branches: MerchantBranch[];
  settings: MerchantSettings;
  securityAlerts: SecurityAlertEvent[];
  onSaveIssuedWarranty: (warranty: Warranty) => void;
  onUpdateInvoiceStatus: (warrantyId: string, status: InvoiceLifecycleStatus) => void;
  onLogSecurityAlert: (alert: Omit<SecurityAlertEvent, 'id' | 'createdAt'>) => void;
  onDeleteWarranty: (warranty: Warranty) => void;
  onUpdateClaimStatus: (claimId: string, status: ClaimStatusKey) => void;
  onCreateOffer: (offer: Omit<MerchantOffer, 'id' | 'createdAt' | 'status'>) => void;
  onToggleOfferStatus: (offerId: string) => void;
  onDeleteOffer: (offerId: string) => void;
  onOfferRedeemed?: (offerId: string, redemptionCount: number) => void;
  onAddBranch: (branch: Omit<MerchantBranch, 'id' | 'merchantName'>) => void;
  onDeleteBranch: (branchId: string) => void;
  onSetMainBranch: (branchId: string) => void;
  onUpdateSession: (next: PortalSession) => void;
  onUpdateSettings: (next: MerchantSettings) => void;
  onSwitchToConsumer: (phone?: string, targetView?: 'warranties' | 'offers') => void;
  onLogout: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onRefresh?: () => void;
  onOpenPrivacy?: () => void;
  refreshing?: boolean;
}

type MerchantNavSection =
  | 'overview'
  | 'warranties'
  | 'offers'
  | 'customers'
  | 'claims'
  | 'branches'
  | 'settings';

const CLAIM_ACTION_STATUSES: ClaimStatusKey[] = [
  'under_review',
  'approved',
  'completed',
  'rejected',
];

export function MerchantPortalView({
  session,
  warranties,
  claims,
  offers,
  branches,
  settings,
  securityAlerts,
  onSaveIssuedWarranty,
  onUpdateInvoiceStatus,
  onLogSecurityAlert,
  onDeleteWarranty,
  onUpdateClaimStatus,
  onCreateOffer,
  onToggleOfferStatus,
  onDeleteOffer,
  onOfferRedeemed,
  onAddBranch,
  onDeleteBranch,
  onSetMainBranch,
  onUpdateSession,
  onUpdateSettings,
  onSwitchToConsumer,
  onLogout,
  onNotify,
  onRefresh,
  onOpenPrivacy,
  refreshing = false,
}: MerchantPortalViewProps) {
  const {
    t,
    lang,
    isRTL,
    dir,
    formatDate,
    formatSAR,
    formatClaimStatus,
    formatClaimType,
    formatDuration,
    formatWarrantyDuration,
  } = useLanguage();
  const isEn = lang === 'en';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const [activeSection, setActiveSection] = useState<MerchantNavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [claimFilter, setClaimFilter] = useState<ClaimStatusKey | 'all'>('all');
  const [offerPrefillPhone, setOfferPrefillPhone] = useState('');
  const [acceptFilter, setAcceptFilter] = useState<'all'|'pending_acceptance'|'accepted'|'rejected'>('all');

  const sectionTitles: Record<MerchantNavSection, string> = useMemo(
    () => ({
      overview: t.merchant.portalTitle,
      warranties: isEn ? 'Issue & Manage Warranties' : 'إصدار وإدارة الضمانات',
      offers: isEn ? 'Offers & Campaigns' : 'إرسال العروض والحملات',
      customers: isEn ? 'Customers Directory' : 'سجل العملاء',
      claims: isEn ? 'Claims & Customer Service' : 'المطالبات وخدمة العملاء',
      branches: isEn ? 'Branch Management' : 'إدارة الفروع',
      settings: isEn ? 'Business Settings' : 'إعدادات المنشأة',
    }),
    [isEn, t.merchant.portalTitle]
  );

  const merchantName =
    session.merchantName || (isEn ? 'My business' : 'منشأتي');
  const merchantCR = session.merchantCR || '';

  const merchantWarranties = useMemo(
    () =>
      warranties
        .filter((w) => w.store === merchantName)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [warranties, merchantName]
  );

  const acceptanceCounts = useMemo(() => ({
    total: merchantWarranties.length,
    pending: merchantWarranties.filter((w) => (w.consumerAcceptanceStatus ?? 'pending_acceptance') === 'pending_acceptance').length,
    accepted: merchantWarranties.filter((w) => w.consumerAcceptanceStatus === 'accepted').length,
    rejected: merchantWarranties.filter((w) => w.consumerAcceptanceStatus === 'rejected').length,
  }), [merchantWarranties]);
  const recentFiltered = useMemo(() => acceptFilter === 'all' ? merchantWarranties : merchantWarranties.filter((w) => (w.consumerAcceptanceStatus ?? 'pending_acceptance') === acceptFilter), [merchantWarranties, acceptFilter]);

  const merchantClaims = useMemo(
    () =>
      claims
        .filter((c) => c.store === merchantName)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [claims, merchantName]
  );

  const filteredClaims = useMemo(() => {
    if (claimFilter === 'all') return merchantClaims;
    return merchantClaims.filter((c) => c.status === claimFilter);
  }, [merchantClaims, claimFilter]);

  const merchantOffers = useMemo(
    () =>
      offers
        .filter((o) => o.merchantName === merchantName)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [offers, merchantName]
  );

  const merchantBranches = useMemo(
    () => branches.filter((b) => b.merchantName === merchantName || !b.merchantName),
    [branches, merchantName]
  );

  const activeWarrantiesCount = useMemo(
    () =>
      merchantWarranties.filter(
        (w) => getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30).key !== 'expired'
      ).length,
    [merchantWarranties, settings.autoNotifyExpiringDays]
  );

  const totalValue = useMemo(
    () =>
      merchantWarranties.reduce((sum, w) => {
        const parsed = Number.parseFloat(w.price);
        return Number.isFinite(parsed) && parsed > 0 ? sum + parsed : sum;
      }, 0),
    [merchantWarranties]
  );

  const openClaimsCount = useMemo(
    () => merchantClaims.filter((c) => c.status === 'under_review').length,
    [merchantClaims]
  );

  const activeOffersCount = useMemo(
    () => merchantOffers.filter((o) => o.status === 'active').length,
    [merchantOffers]
  );

  const uniqueCustomersCount = useMemo(
    () => new Set(merchantWarranties.map((w) => w.consumerPhone).filter(Boolean)).size,
    [merchantWarranties]
  );

  const verifiedInvoicesCount = useMemo(
    () => warranties.filter((w) => w.verificationStatus !== 'warning').length,
    [warranties]
  );

  const transferredWarrantiesCount = useMemo(
    () => warranties.filter((w) => w.transferred || (w.transferHistory && w.transferHistory.length > 0)).length,
    [warranties]
  );

  const navItems: Array<{
    id: MerchantNavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: t.merchant.tabs.overview, icon: DashboardGridIcon },
    {
      id: 'warranties',
      label: t.merchant.tabs.warranties,
      icon: MyWarrantiesIcon,
      count: merchantWarranties.length || undefined,
    },
    {
      id: 'offers',
      label: t.merchant.tabs.offers,
      icon: OffersIcon,
      count: activeOffersCount || undefined,
    },
    {
      id: 'customers',
      label: t.merchant.tabs.customers,
      icon: CustomersIcon,
      count: uniqueCustomersCount || undefined,
    },
    {
      id: 'claims',
      label: t.nav.claims,
      icon: ClaimsIcon,
      count: openClaimsCount || undefined,
    },
    {
      id: 'branches',
      label: t.merchant.tabs.branches,
      icon: BranchesIcon,
      count: merchantBranches.length || undefined,
    },
    { id: 'settings', label: t.merchant.tabs.settings, icon: SettingsGearIcon },
  ];

  const handleSelectSection = (id: MerchantNavSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  const closedTranslate = isRTL ? 'translate-x-full' : '-translate-x-full';

  return (
    <div dir={dir} className="min-h-screen bg-[#f4faf6] text-[#0f2e20]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#09291a]/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Business Portal Sidebar */}
      <aside
        aria-label={t.merchant.portalTitle}
        className={`fixed inset-y-0 start-0 z-40 flex w-[min(264px,86vw)] flex-col bg-[#0f5132] text-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : closedTranslate
        }`}
      >
        <div className="safe-top-drawer px-4 pt-5 pb-4">
          <div className="relative rounded-2xl bg-white p-3.5 text-[#0f5132] shadow-sm">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={t.nav.close}
              className="absolute top-2 end-2 grid h-8 w-8 place-items-center rounded-lg text-[#0f5132]/70 hover:bg-[#e8f5ee] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt={t.brandName}
                className="h-10 w-10 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-extrabold text-[#0f5132]">{t.brandName}</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10px] font-bold text-[#198754]">
                  <StoreIcon className="h-4 w-4" />
                  <span>{t.header.roleMerchant}</span>
                </span>
              </div>
            </div>
            <p className="mt-2.5 truncate border-t border-[#e8f2ec] pt-2 text-[12px] font-bold text-[#0f2e20]">
              {merchantName}
            </p>
            <p className="font-mono text-[10.5px] text-[#5d786a]" dir="ltr">
              CR: {merchantCR || '—'}
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[50px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-start text-[14px] transition-colors ${
                  active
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
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#0f5132]/75' : 'text-[#b4dcc7]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
          {/* تحت إعدادات المنشأة مباشرة */}
          <AppUpdateMenuItem />
        </nav>

        <div className="mt-auto space-y-2 border-t border-white/15 p-4">
          <button
            type="button"
            onClick={() => onSwitchToConsumer()}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white px-3 text-[12.5px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
          >
            <User className="h-4 w-4 text-[#198754]" />
            <span>{t.merchant.switchToConsumer}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.merchant.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen flex-col lg:ms-[264px]">
        {/* Curved emerald topbar */}
        <header className="app-topbar sticky top-0 z-20 overflow-hidden rounded-b-[24px] bg-[#0f5132] text-white shadow-[0_6px_18px_rgba(15,81,50,0.16)]">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <div className="relative flex h-[72px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t.nav.mainMenu}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex shrink-0 items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm min-[431px]:h-10 min-[431px]:w-10">
                  <img
                    src={`${import.meta.env.BASE_URL}logo-shield.png`}
                    alt={t.brandName}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="hidden whitespace-nowrap text-[15px] font-extrabold leading-none tracking-tight text-white min-[1100px]:block sm:text-[16px]">
                  {t.brandName}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="truncate text-[17px] font-extrabold sm:text-[20px]">
                    {sectionTitles[activeSection]}
                  </h1>
                  <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#e8f5ee] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0f5132] min-[1100px]:inline-flex">
                    <BadgeCheck className="h-3.5 w-3.5 text-[#198754]" />
                    <span>{t.merchant.verifiedBadge}</span>
                  </span>
                </div>
                <p className="hidden truncate text-[11.5px] text-[#bfe3d0] min-[1100px]:block">
                  {merchantName} • VAT:{' '}
                  <span className="font-mono" dir="ltr">
                    {settings.vatNumber || '—'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onRefresh && (
                <button type="button" onClick={onRefresh} disabled={refreshing} aria-label={isEn ? 'Refresh' : 'تحديث'} className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white hover:bg-white/20 disabled:opacity-60">
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{isEn ? 'Refresh' : 'تحديث'}</span>
                </button>
              )}
              <LanguageToggleButton variant="header" className="min-h-[38px]" />
              <button
                type="button"
                onClick={() => setActiveSection('offers')}
                className="hidden min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3 text-[12px] font-bold text-white hover:bg-white/20 min-[1100px]:flex"
              >
                <OffersIcon className="h-6 w-6" />
                <span>{t.merchant.tabs.offers}</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchToConsumer()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
              >
                <User className="h-4 w-4 text-[#198754]" />
                <span className="hidden whitespace-nowrap min-[900px]:inline">{t.merchant.switchToConsumer}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1260px] flex-1 space-y-4 px-3 py-4 pb-28 min-[431px]:space-y-5 lg:pb-12 min-[431px]:px-4 min-[431px]:py-5 sm:px-6 lg:px-8 lg:py-6">
          {activeSection === 'overview' && (
            <div className="space-y-5">
              {/* Greeting — same approach as consumer dashboard */}
              <section className="px-0.5 pt-1">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#dcebe2] bg-white p-1 shadow-sm">
                    <img
                      src={`${import.meta.env.BASE_URL}logo-shield.png`}
                      alt={t.brandName}
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <span className="truncate text-[21px] font-extrabold tracking-tight text-[#0D5C34] sm:text-[23px]">
                    {t.brandName}
                  </span>
                </div>
                <h2 className="mt-5 text-[28px] font-extrabold leading-tight tracking-tight text-[#0D5C34] sm:text-[34px]">
                  {isEn ? `Welcome, ${merchantName} 👋` : `أهلاً بك، ${merchantName} 👋`}
                </h2>
                <p className="mt-1.5 text-[15px] font-medium text-[#456655]">
                  {isEn ? 'Your issued warranties, organized' : 'ضمانات منشأتك محفوظة ومرتبة'}
                </p>
                <p className="mt-0.5 text-[13px] text-[#6c8276]">
                  {isEn ? 'Last updated: today' : 'آخر تحديث: اليوم'}
                </p>
              </section>
              {(!session.merchantName || !merchantCR || !settings.city || !settings.address || !settings.vatNumber) && (
                <button type="button" onClick={() => setActiveSection('settings')} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e8c38e] bg-[#fffaf2] px-4 py-3 text-start text-[13px] font-bold text-[#7a4a12]">
                  <span>{isEn ? 'Complete your business details (city, address, VAT) so they appear on issued warranties.' : 'أكمل بيانات منشأتك الحقيقية (الاسم، السجل التجاري، المدينة، العنوان، الرقم الضريبي) لتظهر على الضمانات الصادرة.'}</span>
                  <span className="rounded-lg bg-[#a5560e] px-3 py-1.5 text-white">{isEn ? 'Set up now' : 'إعداد سريع'}</span>
                </button>
              )}
              {/* Verified Merchant Badge Banner */}
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#b7dcc6] bg-gradient-to-r from-[#e8f5ee] to-white px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
                    <StoreIcon className="h-11 w-11" />
                  </span>
                  <div>
                    <p className="text-[14px] font-extrabold text-[#0f5132]">
                      {t.merchant.verifiedBadge}
                    </p>
                    <p className="text-[12px] text-[#3f5c4d]">
                      {merchantName} · CR: {merchantCR || '—'}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#198754] px-3 py-1 text-[11.5px] font-bold text-white">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>ZATCA TLV & Serial Lock</span>
                </span>
              </section>

              {/* Anti-Fraud Security Metrics Strip */}
              <section className="rounded-2xl border border-[#dcebe2] bg-white p-4 shadow-xs sm:p-5">
                <h2 className="mb-3 text-[14px] font-extrabold text-[#0f5132]">
                  {t.merchant.securityStatsTitle}
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-xl border border-[#c6e6d3] bg-[#edf8f1] p-3.5">
                    <div>
                      <span className="block text-[11.5px] font-bold text-[#3f5c4d]">
                        {t.merchant.verifiedInvoicesStat}
                      </span>
                      <span className="mt-1 block font-mono text-[24px] font-extrabold text-[#0f5132] tabular-nums">
                        {verifiedInvoicesCount}
                      </span>
                    </div>
                    <ActiveShieldIcon className="h-11 w-11 shrink-0" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#f5c2c7] bg-[#fff5f5] p-3.5">
                    <div>
                      <span className="block text-[11.5px] font-bold text-[#7c2d2d]">
                        {t.merchant.suspiciousAlertsStat}
                      </span>
                      <span className="mt-1 block font-mono text-[24px] font-extrabold text-[#c84b4b] tabular-nums">
                        {securityAlerts.length}
                      </span>
                    </div>
                    <ClaimsIcon className="h-11 w-11 shrink-0" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-[#c6e6d3] bg-[#f4faf6] p-3.5">
                    <div>
                      <span className="block text-[11.5px] font-bold text-[#3f5c4d]">
                        {t.merchant.transferredWarrantiesStat}
                      </span>
                      <span className="mt-1 block font-mono text-[24px] font-extrabold text-[#0f5132] tabular-nums">
                        {transferredWarrantiesCount}
                      </span>
                    </div>
                    <TransferIcon className="h-11 w-11 shrink-0" />
                  </div>
                </div>
              </section>

              {/* Merchant acceptance KPIs: exactly the four requested cards */}
              <section className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
                {[
                  { key: 'all' as const, label: isEn ? 'Total Issued' : 'إجمالي الضمانات الصادرة', value: acceptanceCounts.total, color: 'text-[#0f5132]' },
                  { key: 'pending_acceptance' as const, label: isEn ? 'Pending Consumer Acceptance' : 'بانتظار قبول المستهلك', value: acceptanceCounts.pending, color: 'text-[#a5560e]' },
                  { key: 'accepted' as const, label: isEn ? 'Accepted & Verified' : 'مقبولة وموثّقة', value: acceptanceCounts.accepted, color: 'text-[#198754]' },
                  { key: 'rejected' as const, label: isEn ? 'Rejected / Needs Correction' : 'مرفوضة أو تحتاج تصحيح', value: acceptanceCounts.rejected, color: 'text-[#c84b4b]' },
                ].map((c) => (
                  <button key={c.key} type="button" onClick={() => setAcceptFilter(c.key)} aria-pressed={acceptFilter === c.key} className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-2 py-4 text-center shadow-sm transition-transform hover:-translate-y-0.5 active:scale-[.98] sm:py-5 ${acceptFilter === c.key ? 'border-[#198754] bg-[#e2f2e9]' : 'border-[#cfe6d8] bg-gradient-to-b from-[#eef8f2] to-[#e2f2e9]'}`}>
                    <span className="max-w-full text-center text-[12.5px] font-bold leading-tight text-[#33523f]">{c.label}</span>
                    <span className={`block text-[30px] font-extrabold leading-none tabular-nums sm:text-[34px] ${c.color}`}>{c.value}</span>
                  </button>
                ))}
              </section>

              {/* Quick Actions */}
              <section className="dhamani-card border border-[#e3efe8] bg-white p-5">
                <h2 className="mb-3 text-[15px] font-extrabold text-[#0f5132]">
                  {t.dashboard.quickActions}
                </h2>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setActiveSection('warranties')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#198754] px-3 text-[13px] font-bold text-white hover:bg-[#146c43]"
                  >
                    <AddWarrantyIcon className="h-7 w-7 shrink-0" />
                    <span>{isEn ? 'Issue Warranty' : 'إصدار ضمان'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('offers')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-3 text-[13px] font-bold text-white hover:bg-[#0b3d26]"
                  >
                    <OffersIcon className="h-7 w-7 shrink-0" />
                    <span>{isEn ? 'Send Offer' : 'إرسال عرض'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('branches')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#cce2d5] bg-[#f7fbf8] px-3 text-[13px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    <BranchesIcon className="h-7 w-7 shrink-0" />
                    <span>{t.merchant.tabs.branches}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('settings')}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#cce2d5] bg-[#f7fbf8] px-3 text-[13px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    <SettingsGearIcon className="h-7 w-7 shrink-0" />
                    <span>{t.merchant.tabs.settings}</span>
                  </button>
                </div>
              </section>

              <SmartWarrantyQrIssuer sellerName={merchantName} vatNumber={settings.vatNumber} phone={settings.supportPhone || settings.whatsappNumber} merchantCR={merchantCR} city={settings.city} address={settings.address} isEn={isEn} onNotify={onNotify} />
              <div className="grid gap-5 lg:grid-cols-2">
                {/* Recent issued warranties */}
                <section className="dhamani-card border border-[#e3efe8] bg-white p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-[15.5px] font-extrabold text-[#0f5132]">
                      <span className="icon-3d grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]"><MyWarrantiesIcon className="h-10 w-10" /></span>
                      <span>{isEn ? 'Recently Issued Warranties' : 'أحدث الضمانات الصادرة'}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('warranties')}
                      className="inline-flex items-center gap-1 text-[12px] font-bold text-[#198754] hover:underline"
                    >
                      <span>{isEn ? 'Manage All' : 'إدارة الكل'}</span>
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {([
                      { id: 'all', label: isEn ? 'All' : 'الكل' },
                      { id: 'pending_acceptance', label: isEn ? 'Pending' : 'بانتظار القبول' },
                      { id: 'accepted', label: isEn ? 'Accepted' : 'مقبول' },
                      { id: 'rejected', label: isEn ? 'Rejected' : 'مرفوض' },
                    ] as const).map((f) => (
                      <button key={f.id} type="button" onClick={() => setAcceptFilter(f.id)} className={`min-h-[32px] rounded-lg px-2.5 text-[11.5px] font-bold ${acceptFilter === f.id ? 'bg-[#0f5132] text-white' : 'bg-[#edf6f0] text-[#3f5c4d]'}`}>{f.label}</button>
                    ))}
                  </div>
                  {recentFiltered.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] p-6 text-center text-[13px] text-[#5d786a]">
                      {isEn
                        ? 'No warranties issued yet — click "Issue Warranty" to start.'
                        : 'لم تصدر أي ضمانات بعد — ابدأ بالضغط على «إصدار ضمان».'}
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#e8f2ec]">
                      {recentFiltered.slice(0, 6).map((w) => (
                        <li key={w.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-[#0f2e20]">
                              {w.product}
                            </p>
                            <p className="text-[11.5px] text-[#5d786a]">
                              <span className="font-mono" dir="ltr">
                                {w.invoice}
                              </span>{' '}
                              • {isEn ? 'Customer:' : 'العميل:'}{' '}
                              <span dir="ltr">{maskPhone(w.consumerPhone) || '—'}</span> • {formatTransferDateTime(w.consumerDecisionAt || w.createdAt, isEn ? 'en' : 'ar')}
                            </p>
                          </div>
                          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${w.consumerAcceptanceStatus === 'rejected' ? 'bg-[#fceeee] text-[#b42318]' : w.consumerAcceptanceStatus === 'accepted' ? 'bg-[#e8f5ee] text-[#146c43]' : 'bg-[#fff4e6] text-[#a5560e]'}`}>
                            <BadgeCheck className="h-3 w-3" />
                            <span>{w.consumerAcceptanceStatus === 'rejected' ? (isEn ? 'Rejected' : 'مرفوض') : w.consumerAcceptanceStatus === 'accepted' ? (isEn ? 'Accepted' : 'مقبول') : (isEn ? 'Pending acceptance' : 'بانتظار القبول')} · {formatWarrantyDuration(w)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Active offers snapshot */}
                <section className="dhamani-card border border-[#e3efe8] bg-white p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-[15.5px] font-extrabold text-[#0f5132]">
                      <span className="icon-3d grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]"><OffersIcon className="h-10 w-10" /></span>
                      <span>{isEn ? 'Latest Promotional Offers' : 'آخر العروض الترويجية'}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('offers')}
                      className="inline-flex items-center gap-1 text-[12px] font-bold text-[#198754] hover:underline"
                    >
                      <span>{isEn ? 'Send New Offer' : 'إرسال عرض جديد'}</span>
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {merchantOffers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] p-6 text-center text-[13px] text-[#5d786a]">
                      {isEn
                        ? 'No active offers yet — send your first offer to customers.'
                        : 'لا توجد عروض حالياً — أرسل أول عرض لعملائك.'}
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {merchantOffers.slice(0, 3).map((offer) => (
                        <li
                          key={offer.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#fbfefd] p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-[#0f2e20]">
                              {offer.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#5d786a]">
                              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#198754]">
                                <Tag className="h-3 w-3" />
                                {offer.promoCode}
                              </span>
                              <span>{formatDate(offer.validUntil)}</span>
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-[#0f5132] px-2 py-1 text-[11px] font-bold text-white">
                            {offer.discountValue}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          )}

          {activeSection === 'warranties' && (
            <MerchantWarrantiesTab
              merchantName={merchantName}
              session={session}
              warranties={merchantWarranties}
              allWarranties={warranties}
              branches={merchantBranches}
              settings={settings}
              onSaveIssuedWarranty={onSaveIssuedWarranty}
              onUpdateInvoiceStatus={onUpdateInvoiceStatus}
              onLogSecurityAlert={onLogSecurityAlert}
              onDeleteWarranty={onDeleteWarranty}
              onSwitchToConsumer={(phone) => onSwitchToConsumer(phone, 'warranties')}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'offers' && (
            <MerchantOffersTab
              merchantName={merchantName}
              merchantCR={merchantCR}
              merchantUid={session.accountId}
              offers={merchantOffers}
              onOfferRedeemed={onOfferRedeemed}
              prefillPhone={offerPrefillPhone}
              onClearPrefillPhone={() => setOfferPrefillPhone('')}
              onCreateOffer={onCreateOffer}
              onToggleOfferStatus={onToggleOfferStatus}
              onDeleteOffer={onDeleteOffer}
              onSwitchToConsumerOffers={() => onSwitchToConsumer(undefined, 'offers')}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'customers' && (
            <MerchantCustomersTab
              warranties={merchantWarranties}
              claims={merchantClaims}
              warningDays={settings.autoNotifyExpiringDays || 30}
              onSendOfferToPhone={(phone) => {
                setOfferPrefillPhone(phone);
                setActiveSection('offers');
              }}
              onNotify={onNotify}
            />
          )}

          {activeSection === 'claims' && (
            <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2.5 text-[17px] font-extrabold text-[#0f5132]">
                    <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]"><ClaimsIcon className="h-11 w-11" /></span>
                    <span>{isEn ? 'Customer Claims & After-Sales Support' : 'مطالبات العملاء وخدمة ما بعد البيع'}</span>
                  </h2>
                  <p className="text-[12.5px] text-[#5d786a]">
                    {isEn
                      ? `Claims submitted for products issued by "${merchantName}" appear here for immediate status updates.`
                      : `أي مطالبة يرفعها العميل على منتج صادر من «${merchantName}» تظهر هنا لتحديث حالتها فوراً.`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: isEn ? 'All' : 'الكل' },
                    ...CLAIM_ACTION_STATUSES.map((status) => ({
                      id: status,
                      label: formatClaimStatus(status),
                    })),
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setClaimFilter(f.id)}
                      className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold transition-colors ${
                        claimFilter === f.id
                          ? 'bg-[#0f5132] text-white'
                          : 'bg-[#edf6f0] text-[#3f5c4d] hover:bg-[#e0efe6]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredClaims.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] px-4 py-12 text-center">
                  <ClaimsIcon className="mx-auto mb-2.5 h-14 w-14" />
                  <p className="text-[14px] font-bold text-[#0f5132]">{t.claims.empty}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredClaims.map((claim) => {
                    const st = CLAIM_STATUS_META[claim.status];
                    return (
                      <article
                        key={claim.id}
                        className="rounded-2xl border border-[#dcebe2] bg-[#fbfefd] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex min-w-0 items-center gap-2">
                              <h3 className="text-[15px] font-extrabold text-[#0f2e20]">
                                {claim.warrantyProduct}
                              </h3>
                              <span className="font-mono text-[11px] text-[#5d786a]" dir="ltr">
                                {claim.refNumber}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[12px] text-[#5d786a]">
                              {formatClaimType(claim.type)} • {t.warranties.invoiceNo}:{' '}
                              {claim.invoice || '—'} • <span dir="ltr">{maskPhone(claim.contactPhone)}</span>
                            </p>
                          </div>
                          <span className={`text-[12.5px] font-bold ${st.colorClass}`}>
                            {formatClaimStatus(claim.status)}
                          </span>
                        </div>

                        <p className="mt-2.5 rounded-xl border border-[#e5f0ea] bg-white p-3 text-[13px] text-[#284737]">
                          {claim.issueDescription}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {CLAIM_ACTION_STATUSES.map((status) => (
                              <button
                                key={status}
                                type="button"
                                onClick={() => onUpdateClaimStatus(claim.id, status)}
                                className={`min-h-[36px] rounded-lg px-3 text-[12px] font-bold transition-colors ${
                                  claim.status === status
                                    ? 'bg-[#0f5132] text-white'
                                    : 'border border-[#dcebe2] bg-white text-[#3f5c4d] hover:bg-[#e8f5ee]'
                                }`}
                              >
                                {formatClaimStatus(status)}
                              </button>
                            ))}
                          </div>
                          {claim.contactPhone && (
                            <a
                              href={`tel:${claim.contactPhone}`}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#dcebe2] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                            >
                              <Phone className="h-3.5 w-3.5 text-[#198754]" />
                              <span>{isEn ? 'Call Customer' : 'اتصال بالعميل'}</span>
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeSection === 'branches' && (
            <MerchantBranchesTab
              merchantName={merchantName}
              branches={merchantBranches}
              onAddBranch={onAddBranch}
              onDeleteBranch={onDeleteBranch}
              onSetMainBranch={onSetMainBranch}
            />
          )}

          {activeSection === 'settings' && (
            <MerchantSettingsTab
              session={session}
              settings={settings}
              warranties={merchantWarranties}
              offers={merchantOffers}
              branches={merchantBranches}
              onSaveSession={onUpdateSession}
              onSaveSettings={onUpdateSettings}
              onNotify={(msg) => onNotify(msg)}
              onOpenPrivacy={onOpenPrivacy}
            />
          )}
        </main>
      </div>

      {/* Merchant bottom bar — same approach as consumer BottomNav */}
      <nav
        aria-label={t.merchant.portalTitle}
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#dcebe2] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_22px_rgba(15,81,50,0.08)] lg:hidden"
      >
        <div className="mx-auto grid h-[64px] max-w-lg grid-cols-5 items-center gap-0 px-1 min-[431px]:h-[72px] min-[431px]:gap-0.5 min-[431px]:px-1.5">
          {(
            [
              { id: 'overview', label: isEn ? 'Home' : 'لوحة التحكم', Icon: DashboardGridIcon },
              { id: 'warranties', label: isEn ? 'Warranties' : 'الضمانات', Icon: MyWarrantiesIcon },
              { id: 'customers', label: isEn ? 'Customers' : 'العملاء', Icon: CustomersIcon },
              { id: 'claims', label: t.nav.claims, Icon: ClaimsIcon },
              { id: 'settings', label: t.merchant.tabs.settings, Icon: SettingsGearIcon },
            ] as Array<{ id: MerchantNavSection; label: string; Icon: React.ComponentType<{ className?: string }> }>
          ).map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectSection(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0 rounded-2xl px-0.5 text-[9px] font-bold leading-tight transition-colors min-[400px]:text-[11px] min-[431px]:min-h-[56px] min-[431px]:gap-0.5 min-[431px]:text-[10px] ${
                  active ? 'bg-[#e7f6ee] text-[#0D5C34]' : 'text-[#6c8276] hover:text-[#0D5C34]'
                }`}
              >
                {active && (
                  <span className="absolute -top-[9px] h-[3px] w-10 rounded-full bg-[#10B981]" aria-hidden="true" />
                )}
                <span className="relative">
                  <Icon
                    className={`nav-icon-3d h-[23px] w-[23px] drop-shadow-[0_2px_2px_rgba(6,78,59,0.25)] min-[431px]:h-[27px] min-[431px]:w-[27px] ${
                      active ? 'scale-110' : 'opacity-80 saturate-[0.85]'
                    }`}
                  />
                  {id === 'claims' && openClaimsCount > 0 && (
                    <span className="absolute -top-0.5 -end-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#d94d4d]" />
                  )}
                </span>
                <span className="max-w-full text-center">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
