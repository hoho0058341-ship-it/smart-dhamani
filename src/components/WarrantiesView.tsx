import {
  ArrowLeftRight,
  ChevronDown,
  Clock,
  Download,
  LayoutGrid,
  List,
  Search,
  ShieldCheck,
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
import { WarrantyTable } from './WarrantyTable';
import { useLanguage } from '../i18n';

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
  onAddNew: () => void;
  pendingAcceptanceCount?: number;
  rejectedCount?: number;
  showRejected?: boolean;
  onToggleRejected?: () => void;
  onReviewIncoming?: (warranty?: Warranty) => void;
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
  onAddNew,
  pendingAcceptanceCount = 0,
  rejectedCount = 0,
  showRejected = false,
  onToggleRejected,
  onReviewIncoming,
}: WarrantiesViewProps) {
  const { t, lang, formatCategory } = useLanguage();

  const statusTabs: Array<{ id: WarrantyFilterKey | 'all'; label: string; count: number }> = [
    { id: 'all', label: lang === 'ar' ? 'الكل' : 'All', count: counts.all },
    { id: 'active', label: t.warrantyStatus.active, count: counts.active },
    { id: 'warning', label: t.warrantyStatus.warning, count: counts.warning },
    { id: 'expired', label: t.warrantyStatus.expired, count: counts.expired },
    { id: 'transferred', label: lang === 'ar' ? 'منقولة' : 'Transferred', count: counts.transferred },
  ];

  const hasFilters = query.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  return (
    <section className="glass-card overflow-hidden">
      <div className="space-y-3 border-b border-[#dcebe2] p-3 min-[431px]:space-y-4 sm:p-5">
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
              />
            ))}
          </div>
          <div className="hidden sm:block">
            <WarrantyTable
              items={items}
              onOpenDetails={onOpenDetails}
              onEdit={onEdit}
              onStartClaim={onStartClaim}
            />
          </div>
        </>
      )}
    </section>
  );
}
