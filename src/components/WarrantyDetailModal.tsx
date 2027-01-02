import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  FilePlus2,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type {
  MinistryReportContext,
  ReceiptAttachment,
  ServiceRecord,
  ServiceRecordStatus,
  Warranty,
  WarrantyStatusInfo,
} from '../types/warranty';
import { formatFileSize, formatWarrantyUsage, getReturnWindowStatus, getTodayISODate, isTransferredOut, maskPhone } from '../utils/warrantyLogic';
import { isWarrantyLocked } from '../utils/warrantyLock';
import { formatTransferDateTime } from '../utils/transferTime';
import { getReceiptFromDB } from '../utils/receiptDb';
import { getRepeatedFaultSummary } from '../utils/zatcaDecoder';
import { auditLogLabel } from '../utils/auditLogLabel';
import { ProductThumbnail } from './CategoryIcon';
import { ReplyTemplateChips } from './ReplyTemplateChips';
import { appendTemplateText, SERVICE_FAULT_TEMPLATES } from '../utils/claimReplyTemplates';
import { useLanguage } from '../i18n';
import QRCode from 'qrcode';
import { VerificationBadge } from './VerificationBadge';
import { ownerBadgeText, ownerOrderOf, showsOwnerOrder } from '../utils/ownerOrder';
import { canRequestStoreConfirmation, verificationLevel, VERIFICATION_LABELS } from '../utils/verificationLevel';
import { normalizePhone } from '../utils/acceptPhone';
import { DeclarationTextModal } from './DeclarationConsent';

interface WarrantyDetailModalProps {
  warranty: Warranty | null;
  status: WarrantyStatusInfo | null;
  onClose: () => void;
  onEdit: (warranty: Warranty) => void;
  onRequestDelete: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
  onOpenMinistryReport: (context: MinistryReportContext) => void;
  onOpenTransfer: (warranty: Warranty) => void;
  onAddServiceRecord: (warrantyId: string, record: Omit<ServiceRecord, 'id' | 'createdAt'>) => void;
  onDeleteServiceRecord: (warrantyId: string, recordId: string) => void;
  onShareOrPrint: (
    warranty: Warranty,
    status: WarrantyStatusInfo,
    receipt: ReceiptAttachment | null
  ) => void;
  onSharePublicVerification?: (warranty: Warranty, status: WarrantyStatusInfo) => void;
  onRequestStoreConfirmation?: (
    warranty: Warranty
  ) => Promise<{ code: string; url: string } | null>;
}

export function WarrantyDetailModal({
  warranty,
  status,
  onClose,
  onEdit,
  onRequestDelete,
  onStartClaim,
  onOpenMinistryReport,
  onOpenTransfer,
  onAddServiceRecord,
  onDeleteServiceRecord,
  onShareOrPrint,
  onSharePublicVerification,
  onRequestStoreConfirmation,
}: WarrantyDetailModalProps) {
  const {
    t,
    lang,
    formatDate,
    formatDuration,
    formatWarrantyDuration,
    formatRemaining,
    formatSAR,
    formatCategory,
    formatWarrantyStatus,
    formatInvoiceStatus,
    formatServiceStatus,
  } = useLanguage();

  const [copiedField, setCopiedField] = useState<'invoice' | 'serial' | 'vat' | null>(null);
  const [zoomReceipt, setZoomReceipt] = useState(false);
  const [loadedReceipt, setLoadedReceipt] = useState<ReceiptAttachment | null>(null);

  // Certified Service History form state
  const [showAddService, setShowAddService] = useState(false);
  const [serviceDate, setServiceDate] = useState(getTodayISODate());
  const [serviceFault, setServiceFault] = useState('');
  const [serviceStatus, setServiceStatus] = useState<ServiceRecordStatus>('in_repair');
  const [serviceError, setServiceError] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmLink, setConfirmLink] = useState<{ code: string; url: string } | null>(null);
  const [confirmQr, setConfirmQr] = useState('');
  const [declarationView, setDeclarationView] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    setCopiedField(null);
    setZoomReceipt(false);
    setShowAddService(false);
    setServiceFault('');
    setServiceError('');
    setServiceDate(getTodayISODate());
    setServiceStatus('in_repair');
    setConfirmLink(null);
    setConfirmQr('');
    setDeclarationView(null);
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
  const ownerOrder = ownerOrderOf(warranty);
  // v127: service warranties (warrantyKind 'service') hide the badge.
  const showOwnerBadge = showsOwnerOrder(warranty);
  const isSuspicious = warranty.verificationStatus === 'warning';
  const lifecycle = warranty.invoiceStatus || 'valid';
  const transferredOut = isTransferredOut(warranty);
  const canTransfer = !transferredOut && status.key !== 'expired' && lifecycle === 'valid';
  const serviceHistory = warranty.serviceHistory ?? [];
  const repeatedFault = getRepeatedFaultSummary(serviceHistory);

  const copyValue = async (field: 'invoice' | 'serial' | 'vat', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceFault.trim()) {
      setServiceError(t.serviceHistory.validationFault);
      return;
    }
    onAddServiceRecord(warranty.id, {
      date: serviceDate || getTodayISODate(),
      faultDescription: serviceFault.trim(),
      status: serviceStatus,
    });
    setServiceFault('');
    setServiceError('');
    setShowAddService(false);
  };

  const StatusIcon =
    status.key === 'active'
      ? CheckCircle2
      : status.key === 'warning'
        ? AlertTriangle
        : XCircle;
  const statusColor =
    status.key === 'active'
      ? 'text-[#1b6b3e]'
      : status.key === 'warning'
        ? 'text-[#a5560e]'
        : 'text-[#c84b4b]';
  const barColor =
    status.key === 'active'
      ? 'bg-[#1b6b3e]'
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
        className="animate-modal-in flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#dcebe2] px-5 py-4">
          <h2 id="detail-modal-title" className="text-[16px] font-bold text-[#0f4c2c]">
            {lang === 'ar' ? 'تفاصيل الضمان والسجل الرقابي' : 'Warranty Details & Verification'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="grid h-9 w-9 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4f7f5] hover:text-[#0f4c2c]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-9">
          {/* Header summary */}
          <div className="flex items-start gap-4">
            <ProductThumbnail
              warranty={{ ...warranty, receipt: loadedReceipt ?? undefined }}
              compact
              className="h-20 w-24 shrink-0 rounded-xl border border-[#dcebe2]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-[17px] font-bold text-[#0f4c2c]">{warranty.product}</h3>
<VerificationBadge warranty={warranty} />
              </div>
              <p className="mt-0.5 text-[13px] text-[#5d786a]">
                {warranty.brand} · {warranty.store}
                {warranty.branch ? ` (${warranty.branch})` : ''} · {formatCategory(warranty.category)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                <span className={`inline-flex items-center gap-1.5 font-semibold ${statusColor}`}>
                  <StatusIcon className="h-4 w-4" />
                  <span>{formatWarrantyStatus(status.key)}</span>
                </span>
                <span className="tabular-nums text-[#3f5c4d]">{formatRemaining(status)}</span>
                {!transferredOut && showOwnerBadge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf6e0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#8a6508] ring-1 ring-[#d4a63a]/50">
                    <ShieldCheck className="h-3 w-3" />
                    <span>{ownerBadgeText(ownerOrder, lang === 'ar' ? 'ar' : 'en')}</span>
                  </span>
                )}
                {lifecycle !== 'valid' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      lifecycle === 'refunded'
                        ? 'bg-[#fceeee] text-[#c84b4b]'
                        : 'bg-[#fff4e6] text-[#a5560e]'
                    }`}
                  >
                    {formatInvoiceStatus(lifecycle)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e8f2ec]">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${status.progress}%` }} />
              </div>
              {warranty.issuedByMerchant && warranty.consumerAcceptanceStatus && (
                <div
                  className={`mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-[11.5px] font-bold ${
                    warranty.consumerAcceptanceStatus === 'rejected'
                      ? 'border-[#f5c2c7] bg-[#fff5f5] text-[#b42318]'
                      : warranty.consumerAcceptanceStatus === 'pending_acceptance'
                        ? 'border-[#e8c38e] bg-[#fffaf2] text-[#a5560e]'
                        : 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c]'
                  }`}
                >
                  <span>
                    {warranty.consumerAcceptanceStatus === 'rejected'
                      ? lang === 'ar'
                        ? 'مرفوض / غير مطابق'
                        : 'Rejected / Mismatch'
                      : warranty.consumerAcceptanceStatus === 'pending_acceptance'
                        ? lang === 'ar'
                          ? 'بانتظار القبول'
                          : 'Pending Acceptance'
                        : lang === 'ar'
                          ? 'مقبول وموثّق'
                          : 'Accepted & Verified'}
                  </span>
                  {!transferredOut && showOwnerBadge && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf6e0] px-2 py-0.5 text-[10.5px] font-extrabold text-[#8a6508] ring-1 ring-[#d4a63a]/60">
                      <ShieldCheck className="h-3 w-3" />
                      <span>{ownerBadgeText(ownerOrder, lang === 'ar' ? 'ar' : 'en')}</span>
                    </span>
                  )}
                  {warranty.consumerAcceptanceStatus === 'rejected' &&
                    warranty.consumerRejectionReason && (
                      <span className="font-medium text-[#7a2323]">
                        — {warranty.consumerRejectionReason}
                      </span>
                    )}
                </div>
              )}
            </div>
          </div>

          {/* Invoice Verification Banner */}
          {isSuspicious ? (
            <div className="mt-4 rounded-xl border border-[#f5c2c7] bg-[#fff5f5] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#c84b4b]">
                  <ShieldAlert className="h-4.5 w-4.5 shrink-0" />
                  <span>{t.verification.warning}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenMinistryReport({
                      store: warranty.store,
                      product: warranty.product,
                      vatNumber: warranty.vatNumber,
                      invoice: warranty.invoice,
                      serialNumber: warranty.serialNumber,
                      purchaseDate: warranty.purchase,
                      violationType: 'suspicious_invoice',
                      details: warranty.verificationIssues?.join(' - '),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#c84b4b] px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-[#a93b3b]"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>{t.ministry.button}</span>
                </button>
              </div>
              {warranty.verificationIssues && warranty.verificationIssues.length > 0 && (
                <ul className="mt-2 list-inside list-disc space-y-0.5 text-[11.5px] text-[#842029]">
                  {warranty.verificationIssues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3.5 py-2.5 text-[12px] font-bold text-[#0f4c2c]">
              <div className="flex flex-wrap items-center gap-2">
                <VerificationBadge warranty={warranty} />
                <span className="text-[11.5px] font-semibold leading-relaxed text-[#3f5c4d]">
                  {verificationLevel(warranty) === 'zatca'
                    ? lang === 'ar'
                      ? 'بيانات الفاتورة مقروءة من باركود ZATCA ومقفلة ضد التعديل.'
                      : 'Invoice data decoded from the ZATCA QR and locked.'
                    : verificationLevel(warranty) === 'merchant'
                      ? lang === 'ar'
                        ? `أكّدته المنشأة${warranty.confirmedByMerchantName ? ` (${warranty.confirmedByMerchantName})` : ''} وبياناته الأساسية مقفلة.`
                        : 'Confirmed by the establishment; core data is locked.'
                      : verificationLevel(warranty) === 'document'
                        ? lang === 'ar'
                          ? 'أدخلته بنفسك مع صورة فاتورة مرفقة على جهازك؛ هذا ليس توثيقاً رسمياً من المتجر.'
                          : 'Entered by you with an invoice photo on your device; not official store verification.'
                        : lang === 'ar'
                          ? 'أدخلته بنفسك يدوياً؛ لم يؤكده المتجر بعد.'
                          : 'Entered manually by you; the store has not confirmed it yet.'}
                </span>
              </div>
            </div>
          )}


          {/* Store confirmation for manual warranties */}
          {(canRequestStoreConfirmation(warranty) ||
            warranty.confirmationStatus === 'pending' ||
            warranty.confirmationStatus === 'rejected' ||
            warranty.confirmationStatus === 'blocked') && (
            <div className="mt-3 rounded-xl border border-[#e8c38e] bg-[#fffaf2] p-3.5">
              <p className="text-[13px] font-extrabold text-[#7a5b06]">
                {lang === 'ar' ? 'تأكيد المتجر لهذا الضمان' : 'Store confirmation'}
              </p>
              {warranty.confirmationStatus === 'pending' && !confirmLink ? (
                <p className="mt-1 text-[12px] font-semibold leading-relaxed text-[#5d4a12]">
                  {lang === 'ar'
                    ? 'طلب التأكيد مُرسل وبانتظار قرار المتجر (قبول / رفض). يصلك القرار هنا فور صدوره، والرابط صالح 24 ساعة من إنشائه.'
                    : 'Confirmation request sent; awaiting the store decision. The link is valid for 24 hours.'}
                </p>
              ) : null}
              {(warranty.confirmationStatus === 'rejected' ||
                warranty.confirmationStatus === 'blocked') && (
                <p className="mt-1 text-[12px] font-semibold leading-relaxed text-[#7a2323]">
                  {lang === 'ar' ? 'قرار المتجر: ' : 'Store decision: '}
                  {warranty.confirmationRejectionReason ||
                    (lang === 'ar' ? 'لم يقبل المتجر تأكيد الضمان.' : 'The store did not confirm this warranty.')}
                  {lang === 'ar' ? ' صحّح البيانات ثم اطلب التأكيد من جديد.' : ''}
                </p>
              )}
              {canRequestStoreConfirmation(warranty) && onRequestStoreConfirmation && (
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    try {
                      const link = await onRequestStoreConfirmation(warranty);
                      if (link) {
                        setConfirmLink(link);
                        try {
                          setConfirmQr(await QRCode.toDataURL(link.url, { width: 220, margin: 1 }));
                        } catch { setConfirmQr(''); }
                      }
                    } finally {
                      setConfirmBusy(false);
                    }
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#0f4c2c] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:opacity-60"
                >
                  {confirmBusy
                    ? lang === 'ar' ? 'جارٍ إنشاء الطلب…' : 'Creating request…'
                    : lang === 'ar' ? 'طلب تأكيد المتجر' : 'Request store confirmation'}
                </button>
              )}
              {confirmLink && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-[12px] font-semibold leading-relaxed text-[#5d4a12]">
                    {lang === 'ar'
                      ? 'تم إرسال طلب التأكيد للتاجر، ووصل تنبيهه داخل تطبيق المنشآت إن طابق رقمه الضريبي أو جواله بيانات المتجر. أرسل الرابط واتساب أيضاً، وهو صالح 24 ساعة ولقرار واحد فقط.'
                      : 'Request created. Send the link to the store too; valid 24 hours, one decision only.'}
                  </p>
                  {confirmQr && (
                    <img src={confirmQr} alt="QR" className="mx-auto h-40 w-40 rounded-xl border border-[#e8c38e] bg-white p-1" />
                  )}
                  <div className="grid grid-cols-1 gap-2 min-[431px]:grid-cols-2">
                    {normalizePhone(warranty.storePhone) ? (
                      <a
                        href={`https://wa.me/${normalizePhone(warranty.storePhone).replace('+', '')}?text=${encodeURIComponent(
                          lang === 'ar'
                            ? `السلام عليكم، عندي ضمان مسجل يدوياً لمنتج (${warranty.product}) فاتورة (${warranty.invoice || '—'}) وأطلب تأكيدكم له في تطبيق ضماني الذكي للمنشآت. رابط المراجعة والقبول/الرفض (صالح 24 ساعة): ${confirmLink.url}`
                            : `Hello, please review and confirm my manually recorded warranty (${warranty.product}), invoice (${warranty.invoice || '—'}): ${confirmLink.url}`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-[#1b6b3e] px-4 py-2.5 text-center text-[13px] font-extrabold text-white"
                      >
                        {lang === 'ar' ? 'إرسال واتساب للمتجر' : 'WhatsApp the store'}
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard?.writeText(confirmLink.url).catch(() => undefined)}
                      className="rounded-xl border border-[#d4a63a] bg-white px-4 py-2.5 text-[13px] font-extrabold text-[#7a5b06]"
                    >
                      {lang === 'ar' ? 'نسخ رابط التأكيد' : 'Copy confirmation link'}
                    </button>
                  </div>
                  <p className="break-all text-center font-mono text-[11px] text-[#5d6b63]" dir="ltr">
                    {confirmLink.code}
                  </p>
                </div>
              )}
            </div>
          )}

          {returnInfo.active && (
            <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[#b7dcc6] bg-[#f4f7f5] px-3.5 py-2.5 text-[12px] font-semibold text-[#0f4c2c]">
              <RefreshCw className="h-4 w-4 shrink-0 text-[#1b6b3e]" />
              <span>
                {lang === 'ar' ? (
                  <>
                    مهلة الاستبدال والاسترجاع النظامية — متبقي{' '}
                    <strong className="tabular-nums">{returnInfo.remainDays}</strong>{' '}
                    {returnInfo.remainDays === 1 ? 'يوم' : returnInfo.remainDays === 2 ? 'يومان' : 'أيام'}{' '}
                    (حتى {formatDate(returnInfo.endDate)})
                  </>
                ) : (
                  <>
                    7-Day Return Window — <strong>{returnInfo.remainDays}</strong> day(s) left (until{' '}
                    {formatDate(returnInfo.endDate)})
                  </>
                )}
              </span>
            </div>
          )}

          {/* Core Invoice & Warranty Fields */}
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.invoiceNo}</dt>
              <dd className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate text-start font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                  {warranty.invoice || '—'}
                </span>
                {warranty.invoice && (
                  <button
                    type="button"
                    onClick={() => void copyValue('invoice', warranty.invoice)}
                    aria-label={t.nav.copy}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-white hover:text-[#1b6b3e]"
                  >
                    {copiedField === 'invoice' ? (
                      <Check className="h-3.5 w-3.5 text-[#1b6b3e]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.verification.vatNumber}</dt>
              <dd className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate text-start font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                  {warranty.vatNumber || '—'}
                </span>
                {warranty.vatNumber && (
                  <button
                    type="button"
                    onClick={() => void copyValue('vat', warranty.vatNumber!)}
                    aria-label={t.nav.copy}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-white hover:text-[#1b6b3e]"
                  >
                    {copiedField === 'vat' ? (
                      <Check className="h-3.5 w-3.5 text-[#1b6b3e]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{lang === 'ar' ? 'السجل التجاري' : 'Commercial Registration'}</dt>
              <dd className="mt-1 truncate text-start font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                {warranty.merchantCR || '—'}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.serialNo}</dt>
              <dd className="mt-1 flex items-center justify-between gap-2">
                <span className="truncate text-start font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">
                  {warranty.serialNumber || '—'}
                </span>
                {warranty.serialNumber && (
                  <button
                    type="button"
                    onClick={() => void copyValue('serial', warranty.serialNumber!)}
                    aria-label={t.nav.copy}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-white hover:text-[#1b6b3e]"
                  >
                    {copiedField === 'serial' ? (
                      <Check className="h-3.5 w-3.5 text-[#1b6b3e]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.price}</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatSAR(warranty.price)}
                {warranty.vatAmount ? (
                  <span className="ms-2 text-[11px] font-normal text-[#5d786a]">
                    ({lang === 'ar' ? 'ضريبة:' : 'VAT:'} {formatSAR(warranty.vatAmount)})
                  </span>
                ) : null}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.purchaseDate}</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatDate(warranty.purchase)}
                {warranty.invoiceTime ? (
                  <span className="ms-1.5 font-mono text-[11px] text-[#5d786a]">• {warranty.invoiceTime}</span>
                ) : null}
              </dd>
            </div>

            <div className="rounded-xl bg-[#f7fbf8] p-3">
              <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.expiryDate}</dt>
              <dd className="mt-1 text-[13px] font-semibold tabular-nums text-[#0f2e20]">
                {formatDate(status.endDate)} · {formatWarrantyDuration(warranty)}
                <span className="mt-0.5 block text-[11.5px] font-bold leading-relaxed text-[#155a34]">
                  {formatWarrantyUsage(warranty, lang === 'ar' ? 'ar' : 'en')}
                </span>
              </dd>
            </div>

            {warranty.partNumber && (
              <div className="rounded-xl bg-[#f7fbf8] p-3">
                <dt className="text-[11px] font-medium text-[#5d786a]">{lang === 'ar' ? 'رقم القطعة / الصنف (Part Number)' : 'Part Number'}</dt>
                <dd className="mt-1 text-start font-mono text-[13px] font-semibold text-[#0f2e20]" dir="ltr">{warranty.partNumber}</dd>
              </div>
            )}

            {warranty.storePhone && (
              <div className="rounded-xl bg-[#f7fbf8] p-3 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#5d786a]">{t.warranties.storePhoneLabel}</dt>
                <dd className="mt-1 text-start font-mono text-[13px] font-semibold" dir="ltr">
                  <a href={`tel:${warranty.storePhone}`} className="text-[#1b6b3e] hover:underline">
                    {warranty.storePhone}
                  </a>
                </dd>
              </div>
            )}

            {(warranty.issuedByName || warranty.issuedByStaffId || warranty.issuedByRole) && (
              <div className="rounded-xl bg-[#f7fbf8] p-3 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#5d786a]">{lang === 'ar' ? 'أصدره من المنشأة' : 'Issued by (store staff)'}</dt>
                <dd className="mt-1 text-[13px] font-semibold text-[#0f2e20]">
                  {[warranty.issuedByName, warranty.issuedByRole, warranty.issuedByStaffId ? `${lang === 'ar' ? 'رقم الموظف' : 'Staff ID'} ${warranty.issuedByStaffId}` : ''].filter(Boolean).join(' · ')}
                </dd>
              </div>
            )}

            {warranty.warrantyTerms && (
              <div className="rounded-xl border border-[#dcebe2] bg-white p-3 sm:col-span-2">
                <dt className="text-[11px] font-bold text-[#0f4c2c]">{lang === 'ar' ? 'شروط الضمان من التاجر (للقراءة فقط)' : 'Merchant warranty terms (read-only)'}</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-[#0f2e20]">{warranty.warrantyTerms}</dd>
              </div>
            )}

            {warranty.notes && (
              <div className="rounded-xl border border-[#dcebe2] bg-white p-3 sm:col-span-2">
                <dt className="text-[11px] font-bold text-[#0f4c2c]">{lang === 'ar' ? 'ملاحظات التاجر الأصلية (للقراءة فقط)' : 'Original merchant notes (read-only)'}</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-[#0f2e20]">{warranty.notes}</dd>
              </div>
            )}

            {warranty.consumerNote && (
              <div className="rounded-xl bg-[#f7fbf8] p-3 sm:col-span-2">
                <dt className="text-[11px] font-medium text-[#5d786a]">{lang === 'ar' ? 'ملاحظة شخصية للمستهلك' : 'Consumer personal note'}</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-[#0f2e20]">{warranty.consumerNote}</dd>
              </div>
            )}
          </dl>


          {/* Legal declaration status (منظومة الإقرارات) */}
          <section className="mt-5 rounded-2xl border border-[#d4a63a]/50 bg-[#fffdf5] p-4">
            <h4 className="flex items-center gap-2 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <ShieldCheck className="h-4 w-4 text-[#b8860b]" />
              <span>{lang === 'ar' ? 'حالة التوثيق والإقرار' : 'Documentation & declaration status'}</span>
            </h4>
            <div className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-[#3f5c4d]">
              {warranty.productCondition && (
                <p>
                  <strong className="text-[#0f4c2c]">{lang === 'ar' ? 'حالة المنتج: ' : 'Product condition: '}</strong>
                  {warranty.productCondition === 'used_under_warranty'
                    ? (lang === 'ar' ? 'مستعمل بضمان ساري' : 'Used, under valid warranty')
                    : (lang === 'ar' ? 'جديد' : 'New')}
                  {warranty.conditionNotes ? ` — ${warranty.conditionNotes}` : ''}
                </p>
              )}
              {warranty.merchantDeclarationAccepted ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#155a34]">
                    ✓ {lang === 'ar' ? 'إقرار المنشأة: موثّق بتاريخ' : 'Merchant declaration documented on'}{' '}
                    <span className="tabular-nums">{formatTransferDateTime(warranty.merchantAcceptedAt, lang === 'ar' ? 'ar' : 'en')}</span>
                    {lang === 'ar' ? ' (بتوقيت الرياض)' : ' (Riyadh)'}
                  </span>
                  {warranty.merchantDeclarationText && (
                    <button type="button" onClick={() => setDeclarationView({ title: lang === 'ar' ? 'نص إقرار المنشأة' : 'Merchant declaration text', text: warranty.merchantDeclarationText! })} className="min-h-[36px] rounded-lg border border-[#b7dcc6] bg-white px-3 text-[11.5px] font-extrabold text-[#0f4c2c] hover:bg-[#e8f5ee]">
                      {lang === 'ar' ? 'عرض نص إقرار المنشأة' : 'View merchant declaration'}
                    </button>
                  )}
                </div>
              ) : null}
              {warranty.senderDeclarationAccepted ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#155a34]">
                    ✓ {lang === 'ar' ? 'إقرار الناقل: موثّق بتاريخ' : 'Sender declaration documented on'}{' '}
                    <span className="tabular-nums">{formatTransferDateTime(warranty.senderAcceptedAt, lang === 'ar' ? 'ar' : 'en')}</span>
                    {lang === 'ar' ? ' (بتوقيت الرياض)' : ' (Riyadh)'}
                  </span>
                  {warranty.senderDeclarationText && (
                    <button type="button" onClick={() => setDeclarationView({ title: lang === 'ar' ? 'نص إقرار الناقل' : 'Sender declaration text', text: warranty.senderDeclarationText! })} className="min-h-[36px] rounded-lg border border-[#b7dcc6] bg-white px-3 text-[11.5px] font-extrabold text-[#0f4c2c] hover:bg-[#e8f5ee]">
                      {lang === 'ar' ? 'عرض نص إقرار الناقل' : 'View sender declaration'}
                    </button>
                  )}
                </div>
              ) : null}
              {warranty.declarationAccepted ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#155a34]">
                    ✓ {lang === 'ar' ? 'إقرار العميل/المستلم: موثّق بتاريخ' : 'Customer/recipient declaration documented on'}{' '}
                    <span className="tabular-nums">{formatTransferDateTime(warranty.acceptedAt, lang === 'ar' ? 'ar' : 'en')}</span>
                    {lang === 'ar' ? ' (بتوقيت الرياض)' : ' (Riyadh)'}
                  </span>
                  {warranty.declarationText && (
                    <button type="button" onClick={() => setDeclarationView({ title: lang === 'ar' ? 'نص إقرار العميل/المستلم' : 'Customer/recipient declaration text', text: warranty.declarationText! })} className="min-h-[36px] rounded-lg border border-[#b7dcc6] bg-white px-3 text-[11.5px] font-extrabold text-[#0f4c2c] hover:bg-[#e8f5ee]">
                      {lang === 'ar' ? 'عرض نص الإقرار' : 'View declaration text'}
                    </button>
                  )}
                </div>
              ) : null}
              {!warranty.merchantDeclarationAccepted && !warranty.declarationAccepted && !warranty.senderDeclarationAccepted && (
                <p className="font-bold text-[#5d786a]">
                  {lang === 'ar'
                    ? 'لا يوجد إقرار موثق لهذا الضمان (صدر قبل تفعيل الإقرارات)'
                    : 'No documented declaration for this warranty (issued before declarations were enabled)'}
                </p>
              )}
            </div>
          </section>
          {declarationView && (
            <DeclarationTextModal
              title={declarationView.title}
              text={declarationView.text}
              isEn={lang === 'en'}
              onClose={() => setDeclarationView(null)}
            />
          )}

          {warranty.auditLog && warranty.auditLog.length > 0 && (
            <section className="mt-5 rounded-2xl border border-[#dcebe2] bg-white p-4">
              <h4 className="text-[13.5px] font-extrabold text-[#0f4c2c]">
                {lang === 'ar' ? 'سجل التدقيق' : 'Audit log'}
              </h4>
              <ul className="mt-2 space-y-1.5 text-[12px] text-[#3f5c4d]">
                {[...warranty.auditLog].reverse().slice(0, 20).map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {auditLogLabel(entry.action, lang === 'ar' ? 'ar' : 'en')}
                      {entry.details ? ` — ${entry.details}` : ''}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#5d786a]" dir="ltr">
                      {entry.at.slice(0, 10)} • {entry.at.slice(11, 16)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Certified Service History Section */}
          <section className="mt-5 rounded-2xl border border-[#dcebe2] bg-[#f7fbf8] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#e8f5ee] text-[#0f4c2c]">
                  <Wrench className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-[13.5px] font-extrabold text-[#0f4c2c]">
                    {t.serviceHistory.title}
                  </h4>
                  <p className="text-[11px] text-[#5d786a]">{t.serviceHistory.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddService((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0f4c2c] px-3 py-1.5 text-[11.5px] font-bold text-white transition hover:bg-[#0a3820]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.serviceHistory.addBtn}</span>
              </button>
            </div>

            {/* Repeated Fault Statutory Alert (> 2 times) */}
            {repeatedFault.hasRepeated && (
              <div className="mt-3 rounded-xl border border-[#f5c2c7] bg-[#fff5f5] p-3.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#c84b4b]" />
                  <div className="flex-1">
                    <p className="text-[12.5px] font-extrabold text-[#c84b4b]">
                      {t.serviceHistory.repeatedAlertTitle}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#7c2d2d]">
                      {t.serviceHistory.repeatedAlertDesc
                        .replace('{fault}', repeatedFault.fault)
                        .replace('{count}', String(repeatedFault.count))}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onStartClaim(warranty)}
                        className="rounded-lg bg-[#0f4c2c] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0a3820]"
                      >
                        {t.serviceHistory.requestReplacementBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMinistryReport({
                            store: warranty.store,
                            product: warranty.product,
                            vatNumber: warranty.vatNumber,
                            invoice: warranty.invoice,
                            serialNumber: warranty.serialNumber,
                            purchaseDate: warranty.purchase,
                            violationType: 'repeated_fault',
                            details: `${repeatedFault.fault} (${repeatedFault.count}x)`,
                          })
                        }
                        className="rounded-lg bg-[#c84b4b] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#a93b3b]"
                      >
                        {t.serviceHistory.reportMinistryBtn}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Add Service Record Form */}
            {showAddService && (
              <form
                onSubmit={handleSaveService}
                className="mt-3 space-y-3 rounded-xl border border-[#c2dccd] bg-white p-3.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#3f5c4d]">
                      {t.serviceHistory.dateLabel}
                    </label>
                    <input
                      type="date" lang="en"
                      value={serviceDate}
                      onChange={(e) => setServiceDate(e.target.value)}
                      className="w-full rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-2.5 py-2 text-[12.5px] text-[#0f2e20]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#3f5c4d]">
                      {t.serviceHistory.statusLabel}
                    </label>
                    <select
                      value={serviceStatus}
                      onChange={(e) => setServiceStatus(e.target.value as ServiceRecordStatus)}
                      className="w-full rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-2.5 py-2 text-[12.5px] text-[#0f2e20]"
                    >
                      <option value="in_repair">{t.serviceHistory.statusInRepair}</option>
                      <option value="repaired">{t.serviceHistory.statusRepaired}</option>
                      <option value="replaced">{t.serviceHistory.statusReplaced}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#3f5c4d]">
                    {t.serviceHistory.faultLabel}
                  </label>
                  <ReplyTemplateChips
                    templates={SERVICE_FAULT_TEMPLATES}
                    isEn={lang === 'en'}
                    onPick={(text) => {
                      setServiceFault((prev) => appendTemplateText(prev, text));
                      setServiceError('');
                    }}
                  />
                  <input
                    type="text"
                    value={serviceFault}
                    onChange={(e) => {
                      setServiceFault(e.target.value);
                      setServiceError('');
                    }}
                    placeholder={t.serviceHistory.faultPlaceholder}
                    className="w-full rounded-lg border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-[12.5px] text-[#0f2e20]"
                  />
                  {serviceError && (
                    <p className="mt-1 text-[11px] font-bold text-[#c84b4b]">{serviceError}</p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddService(false)}
                    className="rounded-lg border border-[#dcebe2] px-3 py-1.5 text-[11.5px] font-bold text-[#5d786a]"
                  >
                    {t.nav.cancel}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1b6b3e] px-3.5 py-1.5 text-[11.5px] font-bold text-white hover:bg-[#155a34]"
                  >
                    {t.serviceHistory.saveRecord}
                  </button>
                </div>
              </form>
            )}

            {/* Service History Timeline */}
            {serviceHistory.length === 0 ? (
              <p className="mt-3 text-center text-[12px] text-[#5d786a]">{t.serviceHistory.empty}</p>
            ) : (
              <div className="mt-3 space-y-2">
                {serviceHistory.map((rec) => {
                  const statusTone =
                    rec.status === 'replaced'
                      ? 'bg-[#e8f5ee] text-[#0f4c2c]'
                      : rec.status === 'repaired'
                        ? 'bg-[#e8f5ee] text-[#155a34]'
                        : 'bg-[#fff4e6] text-[#a5560e]';
                  return (
                    <div
                      key={rec.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#dcebe2] bg-white p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold text-[#0f2e20]">{rec.faultDescription}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#5d786a]">
                          <span className="tabular-nums">{formatDate(rec.date)}</span>
                          <span className={`rounded-full px-2 py-0.5 font-bold ${statusTone}`}>
                            {formatServiceStatus(rec.status)}
                          </span>
                          {rec.source === 'merchant' && (
                            <span className="rounded-full bg-[#0f4c2c] px-2 py-0.5 font-bold text-white">
                              {lang === 'ar' ? 'من التاجر' : 'From merchant'}
                              {rec.merchantName ? ` · ${rec.merchantName}` : ''}
                            </span>
                          )}
                        </div>
                        {rec.notes && (
                          <p className="mt-1 text-[12px] leading-relaxed text-[#3f5c4d]">{rec.notes}</p>
                        )}
                      </div>
                      {rec.source !== 'merchant' && (
                      <button
                        type="button"
                        onClick={() => onDeleteServiceRecord(warranty.id, rec.id)}
                        aria-label={t.serviceHistory.deleteConfirm}
                        className="rounded-lg p-1.5 text-[#c84b4b]/70 hover:bg-[#fceeee] hover:text-[#c84b4b]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {transferredOut && (
            <section className="mt-4 rounded-2xl border border-[#d7e0ea] bg-[#f2f6fa] p-4">
              <div className="mb-2 flex items-center gap-2 text-[12.5px] font-extrabold text-[#40566b]">
                <ArrowLeftRight className="h-4 w-4" />
                <span>{lang === 'ar' ? 'إيصال النقل — منقول لمشتري جديد' : 'Transfer receipt — transferred to new buyer'}</span>
              </div>
              <div className="space-y-1 text-[11.5px] font-bold text-[#40566b]">
                {(warranty.transferredToPhone || warranty.transferredToName) && (
                  <p>{lang === 'ar' ? 'المشتري: ' : 'Buyer: '}<span dir="auto">{warranty.transferredToPhone ? maskPhone(warranty.transferredToPhone) : warranty.transferredToName}</span></p>
                )}
                {warranty.transferredOutAt && (
                  <p>{lang === 'ar' ? 'تاريخ ووقت النقل: ' : 'Transferred at: '}<span className="tabular-nums">{formatTransferDateTime(warranty.transferredOutAt, lang)}</span>{lang === 'ar' ? ' بتوقيت الرياض' : ' (Riyadh)'}</p>
                )}
                {warranty.transferReference && (
                  <p>{lang === 'ar' ? 'الرقم المرجعي: ' : 'Reference: '}<span className="font-mono" dir="ltr">{warranty.transferReference}</span></p>
                )}
              </div>
            </section>
          )}

          {/* Ownership Transfer History */}
          {warranty.transferHistory && warranty.transferHistory.length > 0 && (
            <section className="mt-4 rounded-2xl border border-[#dcebe2] bg-[#f4f7f5] p-4">
              <div className="mb-2 flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f4c2c]">
                <ArrowLeftRight className="h-4 w-4 text-[#1b6b3e]" />
                <span>{t.transfer.historyTitle}</span>
              </div>
              <div className="space-y-1.5 text-[11.5px] text-[#3f5c4d]">
                {warranty.transferHistory.map((h) => (
                  <div key={h.id} className="rounded-lg border border-[#dcebe2] bg-white p-2.5">
                    <span className="font-bold text-[#0f2e20]">{h.fromOwner}</span>
                    <span className="mx-1.5">→</span>
                    <span className="font-bold text-[#0f4c2c]">{h.toOwner}</span>
                    <span className="ms-2 font-mono text-[10.5px] text-[#5d786a]">({h.transferCode})</span>
                    <span className="ms-2 tabular-nums text-[10.5px] text-[#5d786a]">{formatTransferDateTime(h.transferredAt, lang)}{lang === 'ar' ? ' بتوقيت الرياض' : ' (Riyadh)'}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Action Strip: Transfer, Ministry Report, Print */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {canTransfer && (
              <button
                type="button"
                onClick={() => onOpenTransfer(warranty)}
                className="inline-flex min-h-[44px] w-full flex-1 items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-[#0f4c2c] px-3 text-center text-[12px] font-bold leading-snug text-white hover:bg-[#0a3820] sm:w-auto sm:px-3.5"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>{t.transfer.button}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onOpenMinistryReport({
                  store: warranty.store,
                  product: warranty.product,
                  vatNumber: warranty.vatNumber,
                  invoice: warranty.invoice,
                  serialNumber: warranty.serialNumber,
                  purchaseDate: warranty.purchase,
                  violationType: isSuspicious
                    ? 'suspicious_invoice'
                    : repeatedFault.hasRepeated
                      ? 'repeated_fault'
                      : 'warranty_refusal',
                })
              }
              className="inline-flex min-h-[44px] w-full flex-1 items-center justify-center gap-2 rounded-xl border border-[#f2c6c6] bg-[#fff5f5] px-3 text-center text-[12px] font-bold leading-snug text-[#c84b4b] hover:bg-[#fceeee] sm:w-auto sm:px-3.5"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>{t.ministry.button}</span>
            </button>

            <button
              type="button"
              onClick={() => onShareOrPrint(warranty, status, loadedReceipt)}
              className="inline-flex min-h-[44px] w-full flex-1 items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-3 text-center text-[12px] font-semibold leading-snug text-[#0f4c2c] hover:bg-[#f4f7f5] sm:w-auto sm:px-4"
            >
              <Share2 className="h-4 w-4" />
              <span>{t.warranties.printCard}</span>
            </button>
            {onSharePublicVerification && (
              <button
                type="button"
                onClick={() => onSharePublicVerification(warranty, status)}
                className="inline-flex min-h-[44px] w-full flex-1 items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-3 text-center text-[12px] font-bold leading-snug text-[#0f4c2c] hover:bg-[#d9efe1] sm:w-auto sm:px-3.5"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{lang === 'ar' ? 'رابط تحقق عام للإعلان' : 'Public verification link'}</span>
              </button>
            )}
          </div>

          {loadedReceipt && (
            <div className="mt-5 border-t border-[#e8f2ec] pt-4">
              <div className="mb-2.5 flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#0f4c2c]">{t.warranties.receiptLabel}</span>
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
                    alt={loadedReceipt.name}
                    className="mx-auto max-h-[200px] rounded object-contain"
                  />
                </button>
              ) : (
                <a
                  href={loadedReceipt.dataUrl}
                  download={loadedReceipt.name}
                  className="flex items-center gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-3.5 text-[13px] font-semibold text-[#0f4c2c] hover:bg-[#e8f5ee]"
                >
                  <FileText className="h-5 w-5 shrink-0 text-[#1b6b3e]" />
                  <span className="truncate">{loadedReceipt.name}</span>
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          {(<button
            type="button"
            onClick={() => onRequestDelete(warranty)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3.5 text-[12px] font-semibold text-[#c84b4b] hover:border-[#f5d0d0] hover:bg-[#fceeee]"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t.nav.delete}</span>
          </button>)}

          <div className="flex items-center gap-2">
            {!transferredOut && (<button
              type="button"
              onClick={() => onEdit(warranty)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-4 text-[12px] font-semibold text-[#0f4c2c] hover:bg-[#e8f5ee]"
            >
              <Pencil className="h-4 w-4" />
              <span>{isWarrantyLocked(warranty) ? (lang === 'ar' ? 'تعديل الملاحظات' : 'Edit notes') : t.nav.edit}</span>
            </button>)}
            {!transferredOut && (<button
              type="button"
              onClick={() => onStartClaim(warranty)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1b6b3e] px-4 text-[12px] font-bold text-white hover:bg-[#155a34]"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.warranties.createClaim}</span>
            </button>)}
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
            aria-label={t.nav.close}
            className="absolute top-4 end-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={loadedReceipt.dataUrl}
            alt={loadedReceipt.name}
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
