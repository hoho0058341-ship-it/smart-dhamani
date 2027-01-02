import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import type { Warranty, WarrantyStatusInfo } from '../types/warranty';
import { formatWarrantyUsage, getReturnWindowStatus, isTransferredOut, maskPhone } from '../utils/warrantyLogic';
import { formatTransferDateTime } from '../utils/transferTime';
import { ProductThumbnail } from './CategoryIcon';
import { VerificationBadge } from './VerificationBadge';
import { ownerBadgeText, ownerOrderOf, showsOwnerOrder } from '../utils/ownerOrder';
import { useLanguage } from '../i18n';
import { useState } from 'react';
import { InvoiceViewModal } from './InvoiceViewModal';

interface WarrantyCardProps {
  warranty: Warranty;
  status: WarrantyStatusInfo;
  onOpenDetails: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onReviewIncoming?: (warranty: Warranty) => void;
  onOpenDevicePage?: (warranty: Warranty) => void;
}

export function WarrantyCard({
  warranty,
  status,
  onOpenDetails,
  onStartClaim,
  onReviewIncoming,
  onOpenDevicePage,
}: WarrantyCardProps) {
  const { t, lang, formatDate, formatRemaining, formatSAR, formatWarrantyStatus, formatWarrantyDuration, formatInvoiceStatus } =
    useLanguage();
  const [showInvoice, setShowInvoice] = useState(false);

  const statusStyles = {
    active: {
      badgeBg: 'bg-[#e8f5ee]',
      badgeText: 'text-[#155a34]',
      bar: 'bg-[#1b6b3e]',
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
  const lifecycle = warranty.invoiceStatus || 'valid';
  const isPendingAcceptance =
    Boolean(warranty.issuedByMerchant) &&
    warranty.consumerAcceptanceStatus === 'pending_acceptance';
  const isAccepted = warranty.consumerAcceptanceStatus === 'accepted';
  const isRejected = warranty.consumerAcceptanceStatus === 'rejected';
  const transferredOut = isTransferredOut(warranty);
  const buyerLabel = warranty.transferredToPhone
    ? maskPhone(warranty.transferredToPhone)
    : warranty.transferredToName;

  return (
    <article className="dhamani-card group flex flex-col overflow-hidden border border-[#e3efe8] bg-white transition-all hover:border-[#b7d6c4]">
      <div className="relative aspect-[16/9] max-h-[92px] w-full overflow-hidden border-b border-[#e8f2ec] min-[431px]:max-h-[156px]">
        <ProductThumbnail warranty={warranty} className="h-full w-full" />

        {hasReceipt && (
          <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-bold text-[#0f4c2c] shadow-xs">
            <FileText className="h-3 w-3 text-[#1b6b3e]" />
            <span>{lang === 'ar' ? 'فاتورة مرفقة' : 'Receipt'}</span>
          </span>
        )}

        {/* Honest verification level badge */}
        <VerificationBadge warranty={warranty} className="absolute top-2 start-2 shadow-xs" />
      </div>

      <div className="flex flex-1 flex-col p-3 min-[431px]:p-4">
        <div className="mb-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3
              className="min-w-0 flex-1 break-words text-[15px] font-extrabold leading-snug text-[#0f4c2c]"
              title={warranty.product}
            >
              {warranty.product}
            </h3>

          </div>
          <p className="mt-0.5 break-words text-[12.5px] font-medium leading-snug text-[#5d786a]">
            {warranty.brand}
            <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
              ·
            </span>
            {warranty.store}
          </p>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${statusStyles.badgeBg} ${statusStyles.badgeText}`}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {formatWarrantyStatus(status.key)} · {formatWarrantyDuration(warranty)}
              </span>
            </span>

            {lifecycle !== 'valid' && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                  lifecycle === 'refunded'
                    ? 'bg-[#fceeee] text-[#c84b4b]'
                    : 'bg-[#fff4e6] text-[#a5560e]'
                }`}
              >
                {formatInvoiceStatus(lifecycle)}
              </span>
            )}

            {!transferredOut && showsOwnerOrder(warranty) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf6e0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#8a6508] ring-1 ring-[#d4a63a]/50">
                <ShieldCheck className="h-3 w-3" />
                <span>{ownerBadgeText(ownerOrderOf(warranty), lang === 'ar' ? 'ar' : 'en')}</span>
              </span>
            )}

            {transferredOut ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e3eaf2] px-2 py-0.5 text-[10.5px] font-extrabold text-[#40566b]">
                <ArrowLeftRight className="h-3 w-3" />
                <span>{lang === 'ar' ? 'منقول لمشتري جديد' : 'Transferred to new buyer'}</span>
              </span>
            ) : warranty.transferred ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10.5px] font-extrabold text-[#0f4c2c]">
                <ArrowLeftRight className="h-3 w-3" />
                <span>{t.transfer.badgeTransferred}</span>
              </span>
            ) : null}
          </div>

          {warranty.price && (
            <span className="text-[12.5px] font-extrabold tabular-nums text-[#0f2e20]">
              {formatSAR(warranty.price)}
            </span>
          )}
        </div>

        {warranty.issuedByMerchant && (
          <div
            className={`mb-2 flex flex-col gap-0.5 rounded-xl border px-2.5 py-1.5 text-[11.5px] font-bold ${
              isRejected
                ? 'border-[#f5c2c7] bg-[#fff5f5] text-[#b42318]'
                : isPendingAcceptance
                  ? 'border-[#d4a63a]/60 bg-[#fdf6e0] text-[#8a6508]'
                  : 'border-[#c6e6d3] bg-[#edf8f1] text-[#0f4c2c]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {isRejected ? (
                <XCircle className="h-3.5 w-3.5 shrink-0 text-[#c84b4b]" />
              ) : isPendingAcceptance ? (
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#d4a63a]" />
              ) : (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#1b6b3e]" />
              )}
              <span>
                {isRejected
                  ? lang === 'ar'
                    ? 'مرفوض / غير مطابق'
                    : 'Rejected / Mismatch'
                  : isPendingAcceptance
                    ? lang === 'ar'
                      ? 'بانتظار القبول — وارد من المتجر'
                      : 'Pending Acceptance — From Store'
                    : isAccepted
                      ? lang === 'ar'
                        ? 'مقبول وموثّق — مُصدر من المتجر'
                        : 'Accepted & Verified — Store Issued'
                      : lang === 'ar'
                        ? 'وارد من المتجر — بانتظار تأكيد القبول'
                        : 'From the store — awaiting acceptance'}
              </span>
            </div>
            {isRejected && warranty.consumerRejectionReason && (
              <p className="text-[10.5px] font-medium text-[#7a2323]">
                {lang === 'ar' ? 'السبب: ' : 'Reason: '}
                {warranty.consumerRejectionReason}
              </p>
            )}
          </div>
        )}

        {transferredOut && (
          <div className="mb-2.5 space-y-0.5 rounded-xl border border-[#d7e0ea] bg-[#f2f6fa] px-2.5 py-1.5 text-[11.5px] font-bold text-[#40566b]">
            {buyerLabel && (
              <p>{lang === 'ar' ? 'المشتري: ' : 'Buyer: '}<span dir="auto">{buyerLabel}</span></p>
            )}
            {warranty.transferredOutAt && (
              <p>
                {lang === 'ar' ? 'تاريخ ووقت النقل: ' : 'Transferred: '}
                <span className="tabular-nums">{formatTransferDateTime(warranty.transferredOutAt, lang)}</span>
                {lang === 'ar' ? ' بتوقيت الرياض' : ' (Riyadh)'}
              </p>
            )}
            {warranty.transferReference && (
              <p>{lang === 'ar' ? 'الرقم المرجعي: ' : 'Reference: '}<span className="font-mono" dir="ltr">{warranty.transferReference}</span></p>
            )}
          </div>
        )}

        {(warranty.transferred || transferredOut) && (
          <p className="mb-2.5 rounded-xl bg-[#f1faf5] px-2.5 py-1.5 text-[11.5px] font-bold leading-relaxed text-[#155a34]">
            {formatWarrantyUsage(warranty, lang === 'ar' ? 'ar' : 'en')}
            <span className="block font-semibold text-[#5d786a]">
              {lang === 'ar' ? 'ينتهي: ' : 'Ends: '}{formatDate(status.endDate)}
            </span>
          </p>
        )}

        {returnInfo.active && !transferredOut && (
          <div className="mb-2.5 flex items-center gap-1.5 rounded-xl bg-[#f1faf5] px-2.5 py-1.5 text-[11.5px] font-bold text-[#155a34]">
            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
            <span>
              {lang === 'ar' ? (
                <>
                  مهلة الاستبدال والاسترجاع: متبقي{' '}
                  <span className="tabular-nums">{returnInfo.remainDays}</span>{' '}
                  {returnInfo.remainDays === 1 ? 'يوم' : returnInfo.remainDays === 2 ? 'يومان' : 'أيام'}
                </>
              ) : (
                <>Return window: {returnInfo.remainDays} day(s) left</>
              )}
            </span>
          </div>
        )}

        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
            <span className="font-bold tabular-nums text-[#0f2e20]">
              {formatRemaining(status)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11.5px] tabular-nums text-[#5d786a]">
              <Calendar className="h-3 w-3 shrink-0" />
              <span>
                {lang === 'ar' ? 'الشراء:' : 'Bought:'} {formatDate(warranty.purchase)}
              </span>
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[#e8f2ec]"
            role="progressbar"
            aria-valuenow={status.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={warranty.product}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${statusStyles.bar}`}
              style={{ width: `${status.progress}%` }}
            />
          </div>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onOpenDetails(warranty)}
            className="min-h-[44px] whitespace-nowrap rounded-[12px] border border-[#dcebe2] bg-white px-3 text-[13px] font-bold text-[#0f4c2c] transition-colors hover:bg-[#f4f7f5]"
          >
            {t.warranties.viewDetails}
          </button>
          {transferredOut ? (
            <button
              type="button"
              onClick={() => onOpenDetails(warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-[12px] bg-[#40566b] px-3 text-[13px] font-extrabold text-white transition-colors hover:bg-[#32465a]"
            >
              {lang === 'ar' ? 'عرض إيصال النقل' : 'View transfer receipt'}
            </button>
          ) : isPendingAcceptance && onReviewIncoming ? (
            <button
              type="button"
              onClick={() => onReviewIncoming(warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-[12px] bg-[#0f4c2c] px-3 text-[13px] font-extrabold text-white transition-colors hover:bg-[#0b3e26]"
            >
              {lang === 'ar' ? 'مراجعة وقبول' : 'Review & Accept'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartClaim(warranty)}
              className="min-h-[44px] whitespace-nowrap rounded-[12px] bg-[#1b6b3e] px-3 text-[13px] font-bold text-white transition-colors hover:bg-[#155a34]"
            >
              {t.warranties.createClaim}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowInvoice(true)}
          className="mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-[#d4a63a]/60 bg-[#fffaf2] px-3 text-[12.5px] font-extrabold text-[#0f4c2c] hover:bg-[#fff3d9]"
        >
          <FileText className="h-4 w-4 text-[#a5560e]" />
          <span>{lang === 'ar' ? 'عرض الفاتورة' : 'View Invoice'}</span>
        </button>
        {onOpenDevicePage && (
          <button
            type="button"
            onClick={() => onOpenDevicePage(warranty)}
            className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] bg-[#0f4c2c] px-3 text-[12.5px] font-extrabold text-white hover:bg-[#0b3e26]"
          >
            <Smartphone className="h-4 w-4 text-[#8fe4b8]" />
            <span>{lang === 'ar' ? 'صفحة الجهاز' : 'Device Page'}</span>
          </button>
        )}
      </div>
      {showInvoice && <InvoiceViewModal warranty={warranty} onClose={() => setShowInvoice(false)} />}
    </article>
  );
}
