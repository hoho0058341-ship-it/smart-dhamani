import {
  AlertTriangle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  FileText,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { Warranty, WarrantyStatusInfo } from '../types/warranty';
import {
  formatArabicDate,
  formatRemainingText,
  formatSAR,
  getReturnWindowStatus,
} from '../utils/warrantyLogic';
import { ProductThumbnail } from './CategoryIcon';

interface WarrantyCardProps {
  warranty: Warranty;
  status: WarrantyStatusInfo;
  onOpenDetails: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
}

export function WarrantyCard({
  warranty,
  status,
  onOpenDetails,
  onStartClaim,
}: WarrantyCardProps) {
  const statusStyles = {
    active: {
      badgeBg: 'bg-[#e8f5ee]',
      badgeText: 'text-[#146c43]',
      bar: 'bg-[#198754]',
      Icon: CheckCircle2,
    },
    warning: {
      badgeBg: 'bg-[#fff4e6]',
      badgeText: 'text-[#a5560e]',
      bar: 'bg-[#e88b32]',
      Icon: AlertTriangle,
    },
    expired: {
      badgeBg: 'bg-[#fceeee]',
      badgeText: 'text-[#c84b4b]',
      bar: 'bg-[#c84b4b]',
      Icon: XCircle,
    },
  }[status.key];

  const StatusIcon = statusStyles.Icon;
  const returnInfo = getReturnWindowStatus(warranty);
  const hasReceipt = Boolean(warranty.receipt || warranty.receiptMeta);

  return (
    <article className="dhamani-card group flex flex-col overflow-hidden border border-[#e3efe8] bg-white transition-all hover:border-[#b7d6c4]">
      <div className="relative aspect-[16/9] max-h-[156px] w-full overflow-hidden border-b border-[#e8f2ec]">
        <ProductThumbnail warranty={warranty} className="h-full w-full" />
        {hasReceipt && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-bold text-[#0f5132] shadow-xs">
            <FileText className="h-3 w-3 text-[#198754]" />
            <span>فاتورة مرفقة</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {/* Product title + verified store Lucide icon + brand/store */}
        <div className="mb-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3
              className="truncate text-[15px] font-extrabold text-[#0f5132]"
              title={warranty.product}
            >
              {warranty.product}
            </h3>
            {warranty.verifiedStore && (
              <span className="shrink-0 text-[#198754]" title="متجر معتمد" aria-label="متجر معتمد">
                <BadgeCheck className="h-4.5 w-4.5" strokeWidth={2.2} />
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[12.5px] font-medium text-[#5d786a]">
            {warranty.brand}
            <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
              ·
            </span>
            {warranty.store}
          </p>
        </div>

        {/* Status badge ("نشط · 24 شهراً") + price */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${statusStyles.badgeBg} ${statusStyles.badgeText}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>
              {status.label} · {warranty.months} {warranty.months === 1 ? 'شهر' : warranty.months === 2 ? 'شهران' : warranty.months <= 10 ? 'أشهر' : 'شهراً'}
            </span>
          </span>
          {warranty.price && (
            <span className="text-[12.5px] font-extrabold tabular-nums text-[#0f2e20]">
              {formatSAR(warranty.price)}
            </span>
          )}
        </div>

        {warranty.issuedByMerchant && (
          <div className="mb-2 flex items-center gap-1.5 rounded-xl border border-[#c6e6d3] bg-[#edf8f1] px-2.5 py-1.5 text-[11.5px] font-bold text-[#0f5132]">
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#198754]" />
            <span>ضمان رقمي معتمد مُصدر من المتجر</span>
          </div>
        )}

        {returnInfo.active && (
          <div className="mb-2.5 flex items-center gap-1.5 rounded-xl bg-[#f1faf5] px-2.5 py-1.5 text-[11.5px] font-bold text-[#146c43]">
            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
            <span>
              مهلة الاستبدال والاسترجاع: متبقي{' '}
              <span className="tabular-nums">{returnInfo.remainDays}</span>{' '}
              {returnInfo.remainDays === 1 ? 'يوم' : returnInfo.remainDays === 2 ? 'يومان' : 'أيام'}
            </span>
          </div>
        )}

        {/* Sleek progress bar + remaining days */}
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
            <span className="font-bold tabular-nums text-[#0f2e20]">
              {formatRemainingText(status)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11.5px] tabular-nums text-[#5d786a]">
              <Calendar className="h-3 w-3 shrink-0" />
              <span>الشراء: {formatArabicDate(warranty.purchase)}</span>
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[#e8f2ec]"
            role="progressbar"
            aria-valuenow={status.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`المدة المنقضية من ضمان ${warranty.product}`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${statusStyles.bar}`}
              style={{ width: `${status.progress}%` }}
            />
          </div>
        </div>

        {/* Two harmonious bottom action buttons */}
        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onOpenDetails(warranty)}
            aria-label={`تفاصيل ضمان ${warranty.product}`}
            className="min-h-[44px] whitespace-nowrap rounded-[12px] border border-[#dcebe2] bg-white px-3 text-[13px] font-bold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
          >
            التفاصيل
          </button>
          <button
            type="button"
            onClick={() => onStartClaim(warranty)}
            aria-label={`تقديم مطالبة لـ ${warranty.product}`}
            className="min-h-[44px] whitespace-nowrap rounded-[12px] bg-[#198754] px-3 text-[13px] font-bold text-white transition-colors hover:bg-[#146c43]"
          >
            تقديم مطالبة
          </button>
        </div>
      </div>
    </article>
  );
}
