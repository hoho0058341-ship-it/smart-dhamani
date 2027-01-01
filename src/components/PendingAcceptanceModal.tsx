import { useEffect } from 'react';
import { Calendar, Clock, EyeOff, FileText, ShieldCheck, Store, X } from 'lucide-react';
import { useLanguage } from '../i18n';
import { ownerOrdinalLabel } from '../utils/ownerOrder';
import type { InboxCheckStatus } from '../utils/pendingAcceptance';
import { isInvalidInboxStatus } from '../utils/pendingAcceptance';

export interface PendingAcceptanceListEntry {
  key: string;
  store?: string;
  product?: string;
  invoice?: string;
  purchase?: string;
  status: InboxCheckStatus;
  /** v121: product photo + ownership order after acceptance. */
  productImageUrl?: string;
  ownerOrder?: number;
}

interface PendingAcceptanceModalProps {
  open: boolean;
  entries: PendingAcceptanceListEntry[];
  onReview: (key: string) => void;
  onDismiss: (key: string) => void;
  onClose: () => void;
}

const STATUS_LABEL: Record<InboxCheckStatus, { ar: string; en: string }> = {
  checking: { ar: 'جارٍ التحقق…', en: 'Checking…' },
  ready: { ar: 'بانتظار القبول', en: 'Pending acceptance' },
  unavailable: { ar: 'تعذّر التحقق — تحقق من الاتصال', en: 'Could not verify — check connection' },
  claimed: { ar: 'هذا الكود استُخدم مسبقاً', en: 'This code was already used' },
  expired: { ar: 'انتهت صلاحية هذا الكود', en: 'This code has expired' },
  'own-code': { ar: 'صادر من حسابك كتاجر — لا يُقبل ذاتياً', en: 'Issued by your own merchant account' },
  'not-found': { ar: 'لم يتم العثور على هذا الكود', en: 'Code not found' },
};

/**
 * v113: the «بانتظار القبول» tile opens this list of the actual pending
 * invoices instead of redeeming the first inbox code blindly. Acceptable
 * items carry «مراجعة وقبول» into the existing acceptance flow with its
 * legal declaration; used/expired/self items are shown with their reason
 * and can be hidden locally (nothing is deleted).
 */
export function PendingAcceptanceModal({
  open,
  entries,
  onReview,
  onDismiss,
  onClose,
}: PendingAcceptanceModalProps) {
  const { lang, dir, formatDate } = useLanguage();
  const isEn = lang === 'en';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const acceptable = entries.filter((e) => !isInvalidInboxStatus(e.status));
  const invalid = entries.filter((e) => isInvalidInboxStatus(e.status));

  const renderEntry = (entry: PendingAcceptanceListEntry) => {
    const invalidEntry = isInvalidInboxStatus(entry.status);
    return (
      <li
        key={entry.key}
        className={`rounded-2xl border p-3.5 ${invalidEntry ? 'border-[#e8e2d5] bg-[#faf8f2] opacity-90' : 'border-[#cce3d5] bg-[#f7fbf8]'}`}
      >
        <div className="flex items-start justify-between gap-2">
          {entry.productImageUrl && (
            <img
              src={entry.productImageUrl}
              alt={entry.product || ''}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="h-12 w-12 shrink-0 rounded-xl border border-[#e3efe8] bg-white object-contain"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#1b6b3e]">
              <Store className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{entry.store || (isEn ? 'Store' : 'متجر')}</span>
            </div>
            <h3 className="mt-0.5 truncate text-[15px] font-extrabold text-[#0f4c2c]">
              {entry.product || (isEn ? 'Warranty' : 'ضمان')}
            </h3>
            {entry.ownerOrder != null && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#fdf6e0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#8a6508] ring-1 ring-[#d4a63a]/50">
                <ShieldCheck className="h-3 w-3" />
                {isEn
                  ? `You will be owner #${entry.ownerOrder}`
                  : `ستصبح المالك ${ownerOrdinalLabel(entry.ownerOrder)}`}
              </span>
            )}
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] font-semibold text-[#5d786a]">
              {entry.invoice && (
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {isEn ? 'Invoice' : 'فاتورة'} {entry.invoice}
                </span>
              )}
              {entry.purchase && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(entry.purchase)}
                </span>
              )}
            </div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${invalidEntry ? 'bg-[#f3ead9] text-[#8a6a2f]' : 'bg-[#fff4e6] text-[#a5560e]'}`}
          >
            <Clock className="h-3 w-3" />
            {isEn ? STATUS_LABEL[entry.status].en : STATUS_LABEL[entry.status].ar}
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {!invalidEntry && (
            <button
              type="button"
              disabled={entry.status === 'checking'}
              onClick={() => onReview(entry.key)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f4c2c] px-3 text-[13px] font-extrabold text-white hover:bg-[#0b3e26] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-[#8fe4b8]" />
              {entry.status === 'checking'
                ? isEn
                  ? 'Checking…'
                  : 'جارٍ التحقق…'
                : isEn
                  ? 'Review & Accept'
                  : 'مراجعة وقبول'}
            </button>
          )}
          {invalidEntry && (
            <button
              type="button"
              onClick={() => onDismiss(entry.key)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12.5px] font-extrabold text-[#3f5c4d] hover:bg-[#f4f7f5]"
            >
              <EyeOff className="h-4 w-4" />
              {isEn ? 'Hide' : 'إخفاء'}
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-acceptance-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-modal-in flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl">
        <div className="relative bg-[#0f4c2c] px-5 pb-5 pt-4 text-white">
          <div className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15">
                <Clock className="h-6 w-6 text-[#f0cb6c]" />
              </span>
              <div>
                <h2 id="pending-acceptance-title" className="text-[16px] font-extrabold">
                  {isEn ? 'Pending Acceptance' : 'بانتظار القبول'}
                </h2>
                <p className="mt-0.5 text-[11.5px] text-[#bfe3d0]">
                  {isEn
                    ? 'Invoices and warranties sent to your number, awaiting your review.'
                    : 'الفواتير والضمانات المرسلة لرقمك وبانتظار مراجعتك وقبولك.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'إغلاق'}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="py-8 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e8f5ee]">
                <ShieldCheck className="h-7 w-7 text-[#1b6b3e]" />
              </span>
              <p className="mt-3 text-[14px] font-extrabold text-[#0f4c2c]">
                {isEn ? 'Nothing awaiting acceptance' : 'لا يوجد شيء بانتظار القبول'}
              </p>
              <p className="mx-auto mt-1 max-w-[320px] text-[12.5px] leading-relaxed text-[#5d786a]">
                {isEn
                  ? 'When a store issues a warranty to your number it will appear here for review.'
                  : 'عندما يصدر متجر ضماناً لرقمك سيظهر هنا لمراجعته وقبوله.'}
              </p>
            </div>
          ) : (
            <>
              {acceptable.length > 0 && <ul className="space-y-2.5">{acceptable.map(renderEntry)}</ul>}
              {invalid.length > 0 && (
                <>
                  <h3 className="mb-2 mt-4 text-[12px] font-extrabold text-[#8a6a2f]">
                    {isEn ? 'Cannot be accepted' : 'غير قابلة للقبول'}
                  </h3>
                  <ul className="space-y-2.5">{invalid.map(renderEntry)}</ul>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#5d786a]">
                    {isEn
                      ? 'Hiding only removes the item from this list on this device; no warranty or data is deleted.'
                      : 'الإخفاء يزيل العنصر من هذه القائمة على هذا الجهاز فقط، ولا يحذف أي ضمان أو بيانات.'}
                  </p>
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="mt-4 min-h-[44px] w-full rounded-xl border border-[#dcebe2] text-[13px] font-extrabold text-[#3f5c4d] hover:bg-[#f4f7f5]"
          >
            {isEn ? 'Close' : 'إغلاق'}
          </button>
        </div>
      </div>
    </div>
  );
}
