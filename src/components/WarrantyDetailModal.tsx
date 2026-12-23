import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  FileText,
  Pencil,
  RefreshCw,
  Share2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { ReceiptAttachment, Warranty, WarrantyStatusInfo } from '../types/warranty';
import {
  formatArabicDate,
  formatDurationArabic,
  formatFileSize,
  formatRemainingText,
  formatSAR,
  getReturnWindowStatus,
} from '../utils/warrantyLogic';
import { getReceiptFromDB } from '../utils/receiptDb';
import { ProductThumbnail } from './CategoryIcon';

interface WarrantyDetailModalProps {
  warranty: Warranty | null;
  status: WarrantyStatusInfo | null;
  onClose: () => void;
  onEdit: (warranty: Warranty) => void;
  onRequestDelete: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onCopyComplaint: (warranty: Warranty) => void;
  onShareOrPrint: (
    warranty: Warranty,
    status: WarrantyStatusInfo,
    receipt: ReceiptAttachment | null
  ) => void;
}

export function WarrantyDetailModal({
  warranty,
  status,
  onClose,
  onEdit,
  onRequestDelete,
  onStartClaim,
  onCopyComplaint,
  onShareOrPrint,
}: WarrantyDetailModalProps) {
  const [copiedField, setCopiedField] = useState<'invoice' | 'serial' | null>(null);
  const [zoomReceipt, setZoomReceipt] = useState(false);
  const [loadedReceipt, setLoadedReceipt] = useState<ReceiptAttachment | null>(null);

  useEffect(() => {
    setCopiedField(null);
    setZoomReceipt(false);
    if (!warranty) {
      setLoadedReceipt(null);
      return;
    }
    if (warranty.receipt) {
      setLoadedReceipt(warranty.receipt);
      return;
    }
    if (!warranty.receiptMeta) {
      setLoadedReceipt(null);
      return;
    }
    let active = true;
    void getReceiptFromDB(warranty.id).then((found) => {
      if (active) setLoadedReceipt(found);
    });
    return () => {
      active = false;
    };
  }, [warranty?.id, warranty?.receipt, warranty?.receiptMeta]);

  useEffect(() => {
    if (!warranty) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomReceipt) setZoomReceipt(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [warranty, zoomReceipt, onClose]);

  if (!warranty || !status) return null;

  const returnInfo = getReturnWindowStatus(warranty);

  const copyValue = async (field: 'invoice' | 'serial', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const StatusIcon =
    status.key === 'active'
      ? CheckCircle2
      : status.key === 'warning'
        ? AlertTriangle
        : XCircle;
  const statusColor =
    status.key === 'active'
      ? 'text-[#198754]'
      : status.key === 'warning'
        ? 'text-[#a5560e]'
        : 'text-[#c84b4b]';
  const barColor =
    status.key === 'active'
      ? 'bg-[#198754]'
      : status.key === 'warning'
        ? 'bg-[#e88b32]'
        : 'bg-[#c84b4b]';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        className="animate-modal-in flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#dcebe2] px-5 py-4">
          <h2 id="detail-modal-title" className="text-[16px] font-bold text-[#0f5132]">
            تفاصيل الضمان
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التفاصيل"
            className="grid h-9 w-9 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4faf6] hover:text-[#0f5132]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex items-start gap-4">
            <ProductThumbnail
              warranty={{ ...warranty, receipt: loadedReceipt ?? undefined }}
              compact
              className="h-20 w-24 shrink-0 rounded-xl border border-[#dcebe2]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-[17px] font-bold text-[#0f5132]">{warranty.product}</h3>
                {warranty.verifiedStore && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[#198754]">
                    <BadgeCheck className="h-4 w-4" />
                    <span>متجر معتمد</span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] text-[#5d786a]">
                {warranty.brand} · {warranty.store}
                {warranty.branch ? ` (${warranty.branch})` : ''} · {warranty.category}
              </p>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px]">
                <span className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}>
                  <StatusIcon className="h-4 w-4" />
                  <span>{status.label}</span>
                </span>
                <span className="tabular-nums text-[#3f5c4d]">{formatRemainingText(status)}</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e8f2ec]">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${status.progress}%` }} />
              </div>
            </div>
          </div>

          {returnInfo.active && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] px-3.5 py-2.5 text-[12px] font-semibold text-[#0f5132]">
              <RefreshCw className="h-4 w-4 shrink-0 text-[#198754]" />
              <span>
                لا يزال بإمكانك الاستبدال أو الاسترجاع النظامي — متبقي{' '}
                <strong className="tabular-nums">{returnInfo.remainDays}</strong>{' '}
                {returnInfo.remainDays === 1 ? 'يوم' : returnInfo.remainDays === 2 ? 'يومان' : 'أيام'}{' '}
                (حتى {formatArabicDate(returnInfo.endDate)})
              </span>
            </div>
          )}

          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">رقم الفاتورة</dt>
              <dd className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate text-right font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                  {warranty.invoice || '—'}
                </span>
                {warranty.invoice && (
                  <button
                    type="button"
                    onClick={() => void copyValue('invoice', warranty.invoice)}
                    aria-label="نسخ رقم الفاتورة"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-white hover:text-[#198754]"
                  >
                    {copiedField === 'invoice' ? (
                      <Check className="h-3.5 w-3.5 text-[#198754]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">الرقم التسلسلي (Serial/IMEI)</dt>
              <dd className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate text-right font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                  {warranty.serialNumber || '—'}
                </span>
                {warranty.serialNumber && (
                  <button
                    type="button"
                    onClick={() => void copyValue('serial', warranty.serialNumber!)}
                    aria-label="نسخ الرقم التسلسلي"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-white hover:text-[#198754]"
                  >
                    {copiedField === 'serial' ? (
                      <Check className="h-3.5 w-3.5 text-[#198754]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">تاريخ الشراء</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatArabicDate(warranty.purchase)}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">تاريخ انتهاء الضمان</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatArabicDate(status.endDate)}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">مدة الضمان</dt>
              <dd className="mt-1 text-[13px] font-semibold text-[#0f2e20]">
                {formatDurationArabic(warranty.months)}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">قيمة الشراء</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatSAR(warranty.price)}
              </dd>
            </div>

            {warranty.storePhone && (
              <div className="rounded-xl bg-[#f7fbf8] p-3 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#5d786a]">رقم خدمة العملاء</dt>
                <dd className="mt-1 text-right font-mono text-[13px] font-semibold" dir="ltr">
                  <a href={`tel:${warranty.storePhone}`} className="text-[#198754] hover:underline">
                    {warranty.storePhone}
                  </a>
                </dd>
              </div>
            )}

            {warranty.notes && (
              <div className="rounded-xl bg-[#f7fbf8] p-3 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#5d786a]">ملاحظات وشروط الضمان</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-[#0f2e20]">{warranty.notes}</dd>
              </div>
            )}
          </dl>

          {/* Ministry of Commerce quick complaint button */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onCopyComplaint(warranty)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#198754]/30 bg-[#e8f5ee] px-3.5 text-[12px] font-bold text-[#0f5132] hover:bg-[#d7eedf]"
            >
              <Copy className="h-4 w-4 text-[#198754]" />
              <span>نسخ نص شكوى وزارة التجارة (1900)</span>
            </button>
            <button
              type="button"
              onClick={() => onShareOrPrint(warranty, status, loadedReceipt)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[12px] font-semibold text-[#0f5132] hover:bg-[#f4faf6]"
            >
              <Share2 className="h-4 w-4" />
              <span>تصدير / طباعة البطاقة</span>
            </button>
          </div>

          {loadedReceipt && (
            <div className="mt-5 border-t border-[#e8f2ec] pt-4">
              <div className="mb-2.5 flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#0f5132]">مرفق الفاتورة</span>
                <span className="text-[#5d786a]">
                  {loadedReceipt.name} · {formatFileSize(loadedReceipt.sizeBytes)}
                </span>
              </div>
              {loadedReceipt.mimeType.startsWith('image/') ? (
                <button
                  type="button"
                  onClick={() => setZoomReceipt(true)}
                  className="block w-full overflow-hidden rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-2 hover:border-[#b7d6c4]"
                >
                  <img
                    src={loadedReceipt.dataUrl}
                    alt="صورة الفاتورة المرفقة"
                    className="mx-auto max-h-[200px] rounded object-contain"
                  />
                  <span className="mt-1.5 block text-center text-[11px] font-semibold text-[#198754]">
                    اضغط لتكبير صورة الفاتورة
                  </span>
                </button>
              ) : (
                <a
                  href={loadedReceipt.dataUrl}
                  download={loadedReceipt.name}
                  className="flex items-center gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-3.5 text-[13px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                >
                  <FileText className="h-5 w-5 shrink-0 text-[#198754]" />
                  <span className="truncate">تحميل ملف الفاتورة ({loadedReceipt.name})</span>
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          <button
            type="button"
            onClick={() => onRequestDelete(warranty)}
            aria-label={`حذف ضمان ${warranty.product}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12px] font-semibold text-[#c84b4b] hover:border-[#f5d0d0] hover:bg-[#fceeee]"
          >
            <Trash2 className="h-4 w-4" />
            <span>حذف</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(warranty)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-4 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              <Pencil className="h-4 w-4" />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              onClick={() => onStartClaim(warranty)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#198754] px-4 text-[12px] font-bold text-white hover:bg-[#146c43]"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>إنشاء مطالبة</span>
            </button>
          </div>
        </div>
      </div>

      {zoomReceipt && loadedReceipt?.mimeType.startsWith('image/') && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomReceipt(false)}
        >
          <button
            type="button"
            onClick={() => setZoomReceipt(false)}
            aria-label="إغلاق المعاينة"
            className="absolute top-4 left-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={loadedReceipt.dataUrl}
            alt="صورة الفاتورة بالحجم الكامل"
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
