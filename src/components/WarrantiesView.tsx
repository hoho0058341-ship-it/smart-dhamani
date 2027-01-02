import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  Clock,
  Download,
  FileText,
  LayoutGrid,
  List,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ViewMode,
  Warranty,
  WarrantyCategory,
  WarrantySortKey,
  WarrantyStatusInfo,
  WarrantyFilterKey,
} from '../types/warranty';
import { WARRANTY_CATEGORIES } from '../utils/warrantyLogic';
import { WarrantyCard } from './WarrantyCard';
import { ProductThumbnail } from './CategoryIcon';
import { ownerBadgeText, ownerOrderOf, showsOwnerOrder } from '../utils/ownerOrder';
import { isTransferredOut } from '../utils/warrantyLogic';
import { InvoiceViewModal } from './InvoiceViewModal';
import { WarrantyTable } from './WarrantyTable';
import { useLanguage } from '../i18n';
import { groupWarrantiesByStore } from '../utils/storeGrouping';

interface WarrantiesViewProps {
  items: Array<{ warranty: Warranty; status: WarrantyStatusInfo }>;
  counts: { all: number; active: number; warning: number; expired: number; transferred: number };
  query: string;
  statusFilter: WarrantyFilterKey | 'all';
  categoryFilter: WarrantyCategory | 'all';
  sortBy: WarrantySortKey;
  viewMode: ViewMode;
  onQueryChange: (value: string) => void;
  onStatusFilterChange: (value: WarrantyFilterKey | 'all') => void;
  onCategoryFilterChange: (value: WarrantyCategory | 'all') => void;
  onSortChange: (value: WarrantySortKey) => void;
  onViewModeChange: (value: ViewMode) => void;
  onResetFilters: () => void;
  onExportCSV: () => void;
  onOpenRedeemTransfer: () => void;
  onOpenDetails: (warranty: Warranty) => void;
  onEdit: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onStartTransfer?: (warranty: Warranty) => void;
  onAddNew: () => void;
  pendingAcceptanceCount?: number;
  rejectedCount?: number;
  showRejected?: boolean;
  onToggleRejected?: () => void;
  onReviewIncoming?: (warranty?: Warranty) => void;
  onOpenDevicePage?: (warranty: Warranty) => void;
}

export function WarrantiesView({
  items,
  counts,
  query,
  statusFilter,
  categoryFilter,
  sortBy,
  viewMode,
  onQueryChange,
  onStatusFilterChange,
  onCategoryFilterChange,
  onSortChange,
  onViewModeChange,
  onResetFilters,
  onExportCSV,
  onOpenRedeemTransfer,
  onOpenDetails,
  onEdit,
  onStartClaim,
  onStartTransfer,
  onAddNew,
  pendingAcceptanceCount = 0,
  rejectedCount = 0,
  showRejected = false,
  onToggleRejected,
  onReviewIncoming,
  onOpenDevicePage,
}: WarrantiesViewProps) {
  const { t, lang, formatCategory } = useLanguage();
  const [invoiceWarranty, setInvoiceWarranty] = useState<Warranty | null>(null);

  const statusTabs: Array<{ id: WarrantyFilterKey | 'all'; label: string; count: number }> = [
    { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: counts.all },
    { id: 'active', label: t.warrantyStatus.active, count: counts.active },
    { id: 'warning', label: t.warrantyStatus.warning, count: counts.warning },
    { id: 'expired', label: t.warrantyStatus.expired, count: counts.expired },
    { id: 'transferred', label: lang === 'ar' ? 'منقولة' : 'Transferred', count: counts.transferred },
  ];

  const hasFilters = query.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  // Safe store grouping (default): same VAT number = one store folder,
  // invoices stay separate inside it, products keep independent cards.
  const [groupMode, setGroupMode] = useState<'store' | 'cards'>('store');
  // All store folders start collapsed (also on every return to this tab,
  // since the view remounts); a store opens only when the user taps it.
  const [expandedStores, setExpandedStores] = useState<Set<string>>(new Set());
  const storeGroups = useMemo(() => groupWarrantiesByStore(items), [items]);
  const toggleStore = (key: string) =>
    setExpandedStores((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section className="glass-card overflow-hidden">
      <div className="space-y-3 border-b border-[#dcebe2] p-3 min-[431px]:space-y-4 sm:p-5">
        <div
          role="tablist"
          aria-label={lang === 'ar' ? 'طريقة عرض الضمانات' : 'Warranty display mode'}
          className="inline-flex w-full rounded-full border border-[#dcebe2] bg-[#eef4f0] p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={groupMode === 'store'}
            onClick={() => setGroupMode('store')}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-extrabold transition-colors sm:flex-initial ${
              groupMode === 'store' ? 'bg-[#0f4c2c] text-white shadow-sm' : 'text-[#3f5c4d] hover:text-[#0f4c2c]'
            }`}
          >
            <Store className="h-4 w-4" />
            <span>{lang === 'ar' ? 'عرض حسب المتجر' : 'By store'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={groupMode === 'cards'}
            onClick={() => setGroupMode('cards')}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-extrabold transition-colors sm:flex-initial ${
              groupMode === 'cards' ? 'bg-[#0f4c2c] text-white shadow-sm' : 'text-[#3f5c4d] hover:text-[#0f4c2c]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>{lang === 'ar' ? 'بطاقات منفردة' : 'Individual cards'}</span>
          </button>
        </div>
        <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
          <div
            role="tablist"
            className="inline-flex w-full overflow-x-auto rounded-xl bg-[#e8f5ee] p-1 sm:w-auto"
          >
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onStatusFilterChange(tab.id)}
                  className={`flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11.5px] min-[431px]:min-h-[40px] min-[431px]:gap-1.5 min-[431px]:px-3.5 min-[431px]:text-[12px] font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#0f4c2c] shadow-xs'
                      : 'text-[#3f5c4d] hover:text-[#0f4c2c]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-75">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full flex-1 sm:w-[235px] sm:basis-auto sm:flex-initial">
              <span className="icon-3d pointer-events-none absolute top-1/2 start-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg bg-gradient-to-br from-[#2d8f56] to-[#0f4c2c] text-[#f0cb6c]"><Search className="h-4 w-4" /></span>
              <input
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t.warranties.searchPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 ps-9 pe-8 text-[13px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#1b6b3e] focus:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label={t.nav.close}
                  className="absolute top-1/2 end-2.5 -translate-y-1/2 text-[#5d786a] hover:text-[#0f4c2c]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="relative w-[calc(50%-4px)] shrink-0 sm:w-auto sm:shrink sm:flex-initial">
              <select
                value={categoryFilter}
                onChange={(e) => onCategoryFilterChange(e.target.value as WarrantyCategory | 'all')}
                className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-white px-2 pe-7 text-[12px] font-medium text-[#0f2e20] sm:px-3 sm:pe-8"
              >
                <option value="all">{t.warranties.allCategories}</option>
                {WARRANTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategory(cat)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 end-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5d786a]" />
            </div>

            <div className="relative w-[calc(50%-4px)] shrink-0 sm:w-auto sm:shrink sm:flex-initial">
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as WarrantySortKey)}
                className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-white px-2 pe-7 text-[12px] font-medium text-[#0f2e20] sm:px-3 sm:pe-8"
              >
                <option value="expiry_asc">{t.warranties.sortExpiry}</option>
                <option value="purchase_desc">{t.warranties.sortPurchase}</option>
                <option value="price_desc">{t.warranties.sortPrice}</option>
                <option value="name_asc">{t.warranties.sortName}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 end-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5d786a]" />
            </div>

            <div className="order-6 inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-1 sm:order-none">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label={t.warranties.gridView}
                className={`grid h-8 w-9 place-items-center rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#0f4c2c] shadow-xs'
                    : 'text-[#5d786a] hover:text-[#0f4c2c]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('table')}
                aria-label={t.warranties.tableView}
                className={`grid h-8 w-9 place-items-center rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-[#0f4c2c] shadow-xs'
                    : 'text-[#5d786a] hover:text-[#0f4c2c]'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenRedeemTransfer}
              className="order-4 inline-flex min-h-[44px] w-full basis-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-3.5 text-[12.5px] font-bold text-[#0f4c2c] hover:bg-[#d6eddf] sm:order-none sm:w-auto sm:basis-auto sm:text-[12px]"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#1b6b3e]" />
              <span>{t.transfer.claimButton}</span>
            </button>

            <button
              type="button"
              onClick={onExportCSV}
              className="order-5 inline-flex min-h-[44px] min-w-[128px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12.5px] font-semibold text-[#0f4c2c] hover:bg-[#f4f7f5] sm:order-none sm:flex-initial sm:text-[12px]"
            >
              <Download className="h-4 w-4 text-[#1b6b3e]" />
              <span>{t.warranties.exportCSV}</span>
            </button>
          </div>
        </div>

        {pendingAcceptanceCount > 0 && onReviewIncoming && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e8c38e] bg-[#fffaf2] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#8a4508]">
              <Clock className="h-4 w-4 shrink-0 text-[#c96f18]" />
              <span>
                {lang === 'ar'
                  ? `لديك ${pendingAcceptanceCount} ضمان وارد من المتاجر بحالة «بانتظار القبول»`
                  : `You have ${pendingAcceptanceCount} incoming store warranty awaiting acceptance`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onReviewIncoming()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0f4c2c] px-3 text-[12px] font-extrabold text-white hover:bg-[#0b3e26]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#8fe4b8]" />
              <span>{lang === 'ar' ? 'مراجعة وقبول' : 'Review & Accept'}</span>
            </button>
          </div>
        )}

        {rejectedCount > 0 && onToggleRejected && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#f2d0d0] bg-[#fff7f7] px-3.5 py-2 text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#b42318]">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>
                {showRejected
                  ? lang === 'ar'
                    ? `عرض الضمانات المرفوضة / غير المطابقة (${rejectedCount})`
                    : `Showing rejected warranties (${rejectedCount})`
                  : lang === 'ar'
                    ? `${rejectedCount} ضمان مرفوض محفوظ خارج الضمانات السارية`
                    : `${rejectedCount} rejected warranty kept outside active warranties`}
              </span>
            </span>
            <button
              type="button"
              onClick={onToggleRejected}
              className="rounded-lg border border-[#f2c6c6] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#b42318] hover:bg-[#fceeee]"
            >
              {showRejected
                ? lang === 'ar'
                  ? 'العودة للسارية'
                  : 'Back to Active'
                : lang === 'ar'
                  ? 'عرض المرفوضة'
                  : 'View Rejected'}
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <ShieldCheck className="mb-3 h-10 w-10 text-[#8aa998]" />
          <h3 className="text-[15px] font-semibold text-[#0f4c2c]">{t.warranties.noResults}</h3>
          <div className="mt-5 flex items-center gap-2.5">
            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f4c2c] hover:bg-[#f4f7f5]"
              >
                {lang === 'ar' ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}
              </button>
            )}
            <button
              type="button"
              onClick={onAddNew}
              className="min-h-[44px] rounded-xl bg-[#1b6b3e] px-5 text-[13px] font-semibold text-white hover:bg-[#155a34]"
            >
              {t.nav.add}
            </button>
          </div>
        </div>
      ) : groupMode === 'store' ? (
        <div className="space-y-4 p-3 sm:p-5">
          {storeGroups.map((group) => {
            const expanded = expandedStores.has(group.key);
            return (
              <section key={group.key} className="overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-xs">
                <button
                  type="button"
                  onClick={() => toggleStore(group.key)}
                  aria-expanded={expanded}
                  className="grid min-h-[56px] w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 bg-gradient-to-l from-[#0f4c2c] to-[#1b6b3e] px-4 py-3 text-start text-white"
                >
                  <span className="icon-3d grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-[#f0cb6c]">
                    <Store className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-extrabold">{group.store || (lang === 'ar' ? 'متجر غير محدد' : 'Unspecified store')}</span>
                    {group.vatNumber && (
                      <span className="block text-[11px] text-white/80 tabular-nums" dir="ltr">
                        {lang === 'ar' ? 'الرقم الضريبي: ' : 'VAT: '}{group.vatNumber}
                      </span>
                    )}
                  </span>
                  <span className="col-span-3 w-fit shrink-0 rounded-full bg-[#d4a63a] px-2.5 py-1 text-[11px] font-extrabold text-[#0f2e20] tabular-nums">
                    {lang === 'ar'
                      ? `${group.invoices.length} فواتير • ${group.productCount} منتجات`
                      : `${group.invoices.length} invoices • ${group.productCount} products`}
                  </span>
                  <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
                {expanded && (
                  <div className="space-y-3 p-3 sm:p-4">
                    {group.invoices.map((invoice) => (
                      <div key={invoice.key} className="rounded-2xl border border-[#e3efe8] bg-[#f7fbf8] p-3">
                        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-extrabold text-[#0f4c2c]">
                          <span>
                            {lang === 'ar' ? 'فاتورة' : 'Invoice'}
                            {invoice.invoice ? ` #${invoice.invoice}` : ''}
                          </span>
                          {invoice.purchase && (
                            <span className="font-semibold text-[#5d786a] tabular-nums" dir="ltr">
                              {invoice.purchase.split('-').reverse().join('/')}
                              {invoice.invoiceTime ? ` ${invoice.invoiceTime}` : ''}
                            </span>
                          )}
                        </div>
                        <div className="space-y-2">
                          {invoice.items.map(({ warranty, status }) => (
                            <article key={warranty.id} className="rounded-xl border border-[#e3efe8] bg-white p-3">
                              <button type="button" onClick={() => onOpenDetails(warranty)} className="block w-full text-start">
                                <span className="flex flex-wrap items-center gap-2">
                                  <ProductThumbnail warranty={warranty} compact className="h-10 w-10 shrink-0 overflow-hidden rounded-lg" />
                                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-extrabold text-[#0f2e20]">{warranty.product}</span>
                                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                                    status.key === 'active'
                                      ? 'bg-[#e8f5ee] text-[#155a34]'
                                      : status.key === 'warning'
                                        ? 'bg-[#fff4e6] text-[#a5560e]'
                                        : 'bg-[#fceeee] text-[#c84b4b]'
                                  }`}>
                                    {status.label}
                                  </span>
                                </span>
                                {warranty.serialNumber && (
                                  <span className="mt-1 block truncate text-[11.5px] text-[#5d786a] tabular-nums" dir="ltr">
                                    {warranty.serialNumber}
                                  </span>
                                )}
                                {!isTransferredOut(warranty) && showsOwnerOrder(warranty) && (
                                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#fdf6e0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#8a6508] ring-1 ring-[#d4a63a]/50">
                                    <ShieldCheck className="h-3 w-3" />
                                    {ownerBadgeText(ownerOrderOf(warranty), lang === 'ar' ? 'ar' : 'en')}
                                  </span>
                                )}
                              </button>
                              <div className="mt-2.5 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => onStartClaim(warranty)}
                                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0f4c2c] px-3 text-[12px] font-extrabold text-white hover:bg-[#0b3e26] sm:flex-initial"
                                >
                                  <Wrench className="h-4 w-4 text-[#f0cb6c]" />
                                  <span>{lang === 'ar' ? 'طلب صيانة' : 'Maintenance'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInvoiceWarranty(warranty)}
                                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d4a63a]/60 bg-[#fffaf2] px-3 text-[12px] font-extrabold text-[#0f4c2c] hover:bg-[#fff3d9] sm:flex-initial"
                                >
                                  <FileText className="h-4 w-4 text-[#a5560e]" />
                                  <span>{lang === 'ar' ? 'عرض الفاتورة' : 'View Invoice'}</span>
                                </button>
                                {onStartTransfer && (
                                  <button
                                    type="button"
                                    onClick={() => onStartTransfer(warranty)}
                                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-3 text-[12px] font-extrabold text-[#0f4c2c] hover:bg-[#d6eddf] sm:flex-initial"
                                  >
                                    <ArrowLeftRight className="h-4 w-4 text-[#1b6b3e]" />
                                    <span>{lang === 'ar' ? 'نقل الضمان' : 'Transfer'}</span>
                                  </button>
                                )}
                              </div>
                              {onOpenDevicePage && (
                                <button
                                  type="button"
                                  onClick={() => onOpenDevicePage(warranty)}
                                  className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0f4c2c] px-3 text-[12px] font-extrabold text-white hover:bg-[#0b3e26]"
                                >
                                  <Smartphone className="h-4 w-4 text-[#8fe4b8]" />
                                  <span>{lang === 'ar' ? 'صفحة الجهاز' : 'Device Page'}</span>
                                </button>
                              )}
                            </article>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map(({ warranty, status }) => (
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
      ) : (
        <>
          {/* Narrow/folded screens: stacked cards instead of a clipped table. */}
          <div className="grid grid-cols-1 gap-3 p-3 sm:hidden">
            {items.map(({ warranty, status }) => (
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
          <div className="hidden sm:block">
            <WarrantyTable
              items={items}
              onOpenDetails={onOpenDetails}
              onEdit={onEdit}
              onStartClaim={onStartClaim}
              onOpenDevicePage={onOpenDevicePage}
            />
          </div>
        </>
      )}
      {invoiceWarranty && (
        <InvoiceViewModal warranty={invoiceWarranty} onClose={() => setInvoiceWarranty(null)} />
      )}
    </section>
  );
}
