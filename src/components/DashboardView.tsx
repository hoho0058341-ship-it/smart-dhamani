import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  FileText,
  LogIn,
  Megaphone,
  ScanBarcode,
  ScanLine,
  ShieldCheck,
  Store,
  XCircle,
} from 'lucide-react';
import type {
  Claim,
  DashboardStats,
  PortalRole,
  PortalSession,
  Warranty,
  WarrantyStatusInfo,
} from '../types/warranty';
import {
  CLAIM_STATUS_META,
  CLAIM_TYPE_LABELS,
  formatArabicDate,
  formatRemainingText,
  formatSAR,
} from '../utils/warrantyLogic';
import { WarrantyCard } from './WarrantyCard';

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
  activeOffersCount?: number;
  onOpenPortal?: (role: PortalRole) => void;
  onOpenOffers?: () => void;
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
  activeOffersCount = 0,
  onOpenPortal,
  onOpenOffers,
}: DashboardViewProps) {
  const kpis = [
    {
      label: 'إجمالي الضمانات',
      value: stats.total,
      sub: formatSAR(stats.totalPortfolioValue),
      icon: ShieldCheck,
      iconBg: 'bg-[#e8f5ee]',
      iconColor: 'text-[#0f5132]',
      valueColor: 'text-[#0f5132]',
      onClick: onViewAllWarranties,
    },
    {
      label: 'ضمانات نشطة',
      value: stats.active,
      sub: formatSAR(stats.totalProtectedValue),
      icon: CheckCircle2,
      iconBg: 'bg-[#e8f5ee]',
      iconColor: 'text-[#198754]',
      valueColor: 'text-[#198754]',
      onClick: () => onFilterByStatus('active'),
    },
    {
      label: 'تنتهي قريباً',
      value: stats.warning,
      sub: `خلال ${warningThresholdDays} يوماً`,
      icon: AlertTriangle,
      iconBg: 'bg-[#fff4e6]',
      iconColor: 'text-[#e88b32]',
      valueColor: 'text-[#c96f18]',
      onClick: () => onFilterByStatus('warning'),
    },
    {
      label: 'ضمانات منتهية',
      value: stats.expired,
      sub: stats.expired > 0 ? 'تحتاج مراجعة' : 'لا يوجد',
      icon: XCircle,
      iconBg: 'bg-[#fceeee]',
      iconColor: 'text-[#c84b4b]',
      valueColor: 'text-[#c84b4b]',
      onClick: () => onFilterByStatus('expired'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Account Portal Strip */}
      {onOpenPortal && (!portalSession || portalSession.isGuest) && (
        <section
          aria-label="تسجيل الدخول أفراد وشركات"
          className="dhamani-card flex flex-col justify-between gap-3 border border-[#cce3d5] bg-[#eef8f2] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f5132] text-white">
              <LogIn className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f5132]">
                أنت تتصفح التطبيق كزائر
              </h2>
              <p className="text-[12px] text-[#456655]">
                سجّل دخولك كـ <strong>أفراد</strong> لربط ضماناتك برقم جوالك أو ادخل من{' '}
                <strong>بوابة الشركات</strong>.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPortal('consumer')}
              className="min-h-[40px] rounded-xl bg-[#198754] px-3.5 text-[12.5px] font-bold text-white transition-colors hover:bg-[#146c43]"
            >
              دخول الأفراد
            </button>
            <button
              type="button"
              onClick={() => onOpenPortal('merchant')}
              className="min-h-[40px] rounded-xl border border-[#0f5132]/25 bg-white px-3.5 text-[12.5px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
            >
              بوابة الشركات
            </button>
          </div>
        </section>
      )}

      {onOpenPortal && portalSession && !portalSession.isGuest && linkedMerchantWarrantiesCount > 0 && (
        <section
          aria-label="ضمانات رقمية مرتبطة بحسابك"
          className="dhamani-card flex flex-wrap items-center justify-between gap-3 border border-[#b7dcc6] bg-[#eef8f2] px-4 py-3 sm:px-5"
        >
          <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#0f5132]">
            <BadgeCheck className="h-5 w-5 shrink-0 text-[#198754]" />
            <span>
              لديك {linkedMerchantWarrantiesCount} ضمان رقمي صادر من المتاجر ومرتبط برقمك{' '}
              <span className="font-mono" dir="ltr">
                {portalSession.phone}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenPortal('merchant')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
          >
            <Store className="h-3.5 w-3.5 text-[#198754]" />
            <span>بوابة الشركات</span>
          </button>
        </section>
      )}

      {/* KPI cards (2x2 on mobile, 4-column on xl desktop) */}
      <section aria-label="ملخص الضمانات" className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="dhamani-card flex flex-col justify-between gap-2.5 border border-[#e3efe8] bg-white p-4 text-right transition-all hover:border-[#b7d6c4] hover:-translate-y-0.5 sm:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-[12px] font-medium text-[#5d786a] sm:text-[13px]">
                  {kpi.label}
                </span>
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${kpi.iconBg} ${kpi.iconColor}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                </span>
              </div>
              <div>
                <span
                  className={`block text-[28px] font-extrabold leading-none tabular-nums sm:text-[32px] ${kpi.valueColor}`}
                >
                  {kpi.value}
                </span>
                <span className="mt-1.5 block text-[11px] font-medium tabular-nums text-[#6c8276] sm:text-[12px]">
                  {kpi.sub}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Center White Card: "الماسح الضوئي الذكي" */}
      <section
        aria-label="الماسح الضوئي الذكي"
        className="dhamani-card border border-[#e3efe8] bg-white p-5 sm:p-6"
      >
        <div className="flex items-start gap-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[#e8f5ee] text-[#198754]">
            <ScanLine className="h-6 w-6" strokeWidth={2.1} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold text-[#0f5132] sm:text-[19px]">
              الماسح الضوئي الذكي
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-[#5d786a]">
              يدعم قراءة فواتير هيئة الزكاة والضريبة (ZATCA QR) والباركود مباشرة دون اتصال بالإنترنت.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2.5 rounded-[14px] bg-[#198754] px-5 py-2.5 text-center text-[14px] font-bold leading-snug text-white shadow-[0_4px_12px_rgba(25,135,84,0.24)] transition-colors hover:bg-[#146c43] active:scale-[0.99]"
          >
            <ScanLine className="h-5 w-5 shrink-0" strokeWidth={2.2} />
            <span>امسح الفاتورة أو الباركود لحفظ الضمان تلقائياً</span>
          </button>

          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border border-[#c8dfd1] bg-[#f7fbf8] px-5 text-[14px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
          >
            <ScanBarcode className="h-5 w-5 text-[#198754]" strokeWidth={2} />
            <span>ابدأ المسح السريع</span>
          </button>
        </div>
      </section>

      {/* Active Store Offers highlight */}
      {onOpenOffers && activeOffersCount > 0 && (
        <section className="dhamani-card flex flex-wrap items-center justify-between gap-3 border border-[#c7e4d3] bg-[#f1faf5] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f5132] text-white">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0f5132]">
                لديك {activeOffersCount} عروض حصرية من المتاجر المعتمدة
              </h2>
              <p className="text-[12px] text-[#4c6f5c]">
                تمديد ضمان مجاني وخصومات صيانة بأكواد جاهزة للاستخدام.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenOffers}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#198754] px-4 text-[12.5px] font-bold text-white hover:bg-[#146c43]"
          >
            <span>تصفح العروض</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </section>
      )}

      {/* Urgent expiring soon alert strip */}
      {expiringSoonItems.length > 0 && (
        <section
          aria-label="ضمانات تنتهي قريباً"
          className="dhamani-card flex flex-col justify-between gap-3 border border-[#f2d4ad] bg-[#fffaf2] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff0d9] text-[#e88b32]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[14px] font-bold text-[#8a4508]">
                لديك{' '}
                {expiringSoonItems.length === 1
                  ? 'ضمان واحد ينتهي قريباً'
                  : `${expiringSoonItems.length} ضمانات تنتهي قريباً`}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#9b5614] sm:text-[13px]">
                {expiringSoonItems[0].warranty.product} —{' '}
                <span className="font-bold tabular-nums">
                  {formatRemainingText(expiringSoonItems[0].status)}
                </span>{' '}
                ({formatArabicDate(expiringSoonItems[0].status.endDate)})
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenDetails(expiringSoonItems[0].warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#e6be8c] bg-white px-3.5 text-[12px] font-bold text-[#8a4508] transition-colors hover:bg-[#fff4e6]"
            >
              عرض التفاصيل
            </button>
            <button
              type="button"
              onClick={() => onStartClaim(expiringSoonItems[0].warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-xl bg-[#e88b32] px-4 text-[12px] font-bold text-white transition-colors hover:bg-[#cf7520]"
            >
              تقديم مطالبة
            </button>
          </div>
        </section>
      )}

      {/* Recent warranties */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4 px-1">
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">أحدث الضمانات</h2>
            <p className="text-[12px] text-[#5d786a]">آخر الأجهزة والمنتجات المسجّلة في محفظتك</p>
          </div>
          <button
            type="button"
            onClick={onViewAllWarranties}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentItems.length === 0 ? (
          <div className="dhamani-card flex flex-col items-center justify-center border border-[#e3efe8] bg-white px-6 py-14 text-center">
            <ShieldCheck className="mb-3 h-10 w-10 text-[#8aa998]" />
            <h3 className="text-[15px] font-bold text-[#0f5132]">لا توجد ضمانات مسجلة بعد</h3>
            <p className="mt-1 max-w-sm text-[13px] text-[#5d786a]">
              ابدأ بمسح أول فاتورة أو إضافة جهاز يدوياً لحفظ تاريخ انتهاء الضمان واستلام التنبيهات في الوقت المناسب.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[44px] rounded-xl bg-[#198754] px-5 text-[13px] font-bold text-white hover:bg-[#146c43]"
              >
                مسح فاتورة الآن
              </button>
              <button
                type="button"
                onClick={onAddNew}
                className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-5 text-[13px] font-bold text-[#0f5132] hover:bg-[#f4faf6]"
              >
                إدخال يدوي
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
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom insights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-5">
          <h2 className="text-[15px] font-extrabold text-[#0f5132]">توزيع الضمانات حسب التصنيف</h2>
          <p className="mt-0.5 text-[12px] text-[#5d786a]">عدد المنتجات وقيمتها التقديرية لكل فئة</p>

          {stats.categoryBreakdown.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5d786a]">
              سيظهر التوزيع تلقائياً عند إضافة الضمانات.
            </p>
          ) : (
            <ul className="mt-5 space-y-4">
              {stats.categoryBreakdown.map((entry) => (
                <li key={entry.category}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-bold text-[#0f2e20]">{entry.category}</span>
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
          )}
        </section>

        <section className="dhamani-card border border-[#e3efe8] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-extrabold text-[#0f5132]">آخر المطالبات</h2>
              <p className="mt-0.5 text-[12px] text-[#5d786a]">متابعة طلبات الصيانة والاستبدال المسجّلة</p>
            </div>
            <button
              type="button"
              onClick={onViewAllClaims}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-[12px] font-bold text-[#198754] hover:bg-[#e8f5ee]"
            >
              <span>إدارة المطالبات</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentClaims.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <FileText className="mb-2 h-8 w-8 text-[#8aa998]" />
              <p className="text-[13px] text-[#5d786a]">لا توجد مطالبات مرفوعة حالياً.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#e8f2ec]">
              {recentClaims.slice(0, 4).map((claim) => {
                const st = CLAIM_STATUS_META[claim.status];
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
                        {CLAIM_TYPE_LABELS[claim.type]}
                        <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
                          ·
                        </span>
                        {claim.store}
                        <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
                          ·
                        </span>
                        {formatArabicDate(claim.createdAt)}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[12px] font-bold ${st.colorClass}`}>
                      {st.label}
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
