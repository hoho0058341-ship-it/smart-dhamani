import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Hash,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import type { Warranty } from '../types/warranty';
import { formatWarrantyUsage, getWarrantyStatus } from '../utils/warrantyLogic';
import { useLanguage } from '../i18n';
import { normalizePhone, validateAcceptPhone, PHONE_MISMATCH_AR, PHONE_MISMATCH_EN } from '../utils/acceptPhone';
import { buildCustomerDeclarationText, buildPeerDeclarationText } from '../utils/declaration';
import { DeclarationConsent } from './DeclarationConsent';
import {
  countCompletedTransfers,
  ownerOrderOf,
  ownerOrdinalLabel,
  prospectiveOwnerOrder,
  showsOwnerOrder,
} from '../utils/ownerOrder';
import { resolveWarrantyProductImage, useProductImageLibraryRevision } from '../utils/productImages';

interface IncomingWarrantyModalProps {
  open: boolean;
  warranties: Warranty[];
  initialWarrantyId?: string | null;
  warningThresholdDays?: number;
  canReturnToMerchant?: boolean;
  accountPhone?: string;
  /** Peer-transfer preview has no registered recipient phone to gate on. */
  phoneGate?: boolean;
  /** Which legal declaration gates acceptance: (ب) merchant or (ج) peer. */
  declarationKind?: 'merchant_to_customer' | 'peer_to_peer';
  onAccept: (warranty: Warranty, enteredPhone: string, declarationText: string) => void;
  onReject: (warranty: Warranty, reason: string) => void;
  onReturnToMerchant?: () => void;
  onClose: () => void;
}

const REJECTION_PRESETS: Array<{ id: string; ar: string; en: string }> = [
  {
    id: 'wrong_product',
    ar: 'المنتج أو المواصفات غير مطابقة',
    en: 'Product or specifications do not match',
  },
  {
    id: 'wrong_serial',
    ar: 'الرقم التسلسلي / IMEI غير مطابق',
    en: 'Serial number / IMEI does not match',
  },
  {
    id: 'wrong_invoice',
    ar: 'رقم الفاتورة أو السعر غير صحيح',
    en: 'Invoice number or price is incorrect',
  },
  {
    id: 'not_mine',
    ar: 'عملية الشراء لا تخصني',
    en: 'This purchase does not belong to me',
  },
];

export function IncomingWarrantyModal({
  open,
  warranties,
  initialWarrantyId,
  warningThresholdDays = 30,
  canReturnToMerchant = false,
  accountPhone,
  phoneGate = true,
  declarationKind = 'merchant_to_customer',
  onAccept,
  onReject,
  onReturnToMerchant,
  onClose,
}: IncomingWarrantyModalProps) {
  const { lang, dir, isRTL, formatDate, formatDuration, formatWarrantyDuration, formatSAR, formatCategory } = useLanguage();
  const isEn = lang === 'en';
  useProductImageLibraryRevision();
  const [activeIndex, setActiveIndex] = useState(0);
  const [rejectMode, setRejectMode] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string>(REJECTION_PRESETS[0].id);
  const [customReason, setCustomReason] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneConfirmedFor, setPhoneConfirmedFor] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState('');
  const [showVerifyCode, setShowVerifyCode] = useState(false);
  // Legal declaration consent: never pre-checked, never remembered.
  const [declarationChecked, setDeclarationChecked] = useState(false);

  useEffect(() => {
    if (!open) {
      setRejectMode(false);
      setCustomReason('');
      setSelectedPreset(REJECTION_PRESETS[0].id);
      return;
    }
    if (initialWarrantyId) {
      const idx = warranties.findIndex((w) => w.id === initialWarrantyId);
      setActiveIndex(idx >= 0 ? idx : 0);
    } else {
      setActiveIndex(0);
    }
    setRejectMode(false);
    setCustomReason('');
  }, [open, initialWarrantyId, warranties.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const activeWarrantyId = warranties[Math.min(Math.max(0, activeIndex), Math.max(0, warranties.length - 1))]?.id;
  useEffect(() => {
    setDeclarationChecked(false);
  }, [open, activeWarrantyId]);

  const safeWarranties = Array.isArray(warranties) ? warranties.filter(Boolean) : [];
  if (!open) return null;
  if (safeWarranties.length === 0) {
    return (
      <div dir={dir} role="dialog" aria-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/60 p-4">
        <div className="w-full max-w-[420px] rounded-[24px] border border-[#dcebe2] bg-white p-6 text-center shadow-2xl">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e8f5ee]"><ShieldCheck className="h-7 w-7 text-[#1b6b3e]" /></span>
          <h2 className="mt-3 text-[16px] font-extrabold text-[#0f4c2c]">{isEn ? 'No warranty awaiting review' : 'لا يوجد ضمان بانتظار المراجعة'}</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#5d786a]">{isEn ? 'This warranty may already have been accepted or rejected. Refresh and try again.' : 'ربما قُبل هذا الضمان أو رُفض من قبل. حدّث الصفحة وحاول مجدداً.'}</p>
          <button type="button" onClick={onClose} className="mt-4 min-h-[48px] w-full rounded-xl bg-[#1b6b3e] text-[14px] font-extrabold text-white">{isEn ? 'Close' : 'إغلاق'}</button>
        </div>
      </div>
    );
  }

  const safeIndex = Math.min(Math.max(0, activeIndex), safeWarranties.length - 1);
  const warranty = safeWarranties[safeIndex];
  if (!warranty) return null;
  const status = getWarrantyStatus(
    {
      purchase: typeof warranty.purchase === 'string' ? warranty.purchase : '',
      months: Number(warranty.months) > 0 ? Number(warranty.months) : 12,
      warrantyDays: warranty.warrantyDays,
    },
    warningThresholdDays
  );
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
  const NextIcon = isRTL ? ChevronLeft : ChevronRight;

  const handleConfirmReject = () => {
    const preset = REJECTION_PRESETS.find((p) => p.id === selectedPreset);
    const reasonText =
      customReason.trim() || (preset ? (isEn ? preset.en : preset.ar) : isEn ? 'Mismatch' : 'غير مطابق');
    onReject(warranty, reasonText);
    setRejectMode(false);
    setCustomReason('');
  };

  const phoneCheck = validateAcceptPhone({ entered: phoneInput, consumerPhone: warranty.consumerPhone, accountPhone });
  const phoneGateOpen = phoneGate && phoneConfirmedFor !== warranty.id;
  const confirmPhone = () => {
    if (!normalizePhone(phoneInput)) { setPhoneError(isEn ? 'Enter a valid mobile (05xxxxxxxx)' : 'أدخل رقم جوال صحيح (05xxxxxxxx)'); return; }
    if (!phoneCheck.ok) { setPhoneError(isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR); return; }
    setPhoneError(''); setPhoneConfirmedFor(warranty.id);
  };
  if (phoneGateOpen) {
    return (
      <div dir={dir} role="dialog" aria-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/60 p-4">
        <div className="w-full max-w-[420px] rounded-[24px] border border-[#dcebe2] bg-white p-6 text-center shadow-2xl">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e8f5ee]"><ShieldCheck className="h-7 w-7 text-[#1b6b3e]" /></span>
          <h2 className="mt-3 text-[16px] font-extrabold text-[#0f4c2c]">{isEn ? 'Confirm your mobile first' : 'أكّد رقم جوالك أولاً'}</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#5d786a]">{isEn ? 'Invoice details stay hidden until your mobile matches the number this warranty was sent to.' : 'تفاصيل الفاتورة تبقى مخفية حتى يطابق جوالك الرقم المرسل إليه الضمان.'}</p>
          <input value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} inputMode="tel" dir="ltr" placeholder="05xxxxxxxx" className="mt-4 min-h-[48px] w-full rounded-xl border border-[#cce2d5] px-3 text-center text-[15px] font-bold text-[#0f2e20]" />
          {(phoneError || (normalizePhone(phoneInput) && !phoneCheck.ok)) && <p className="mt-2 text-[12px] font-bold text-[#b42318]">{phoneError || (isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR)}</p>}
          <button type="button" onClick={confirmPhone} disabled={!phoneCheck.ok} className="mt-4 min-h-[48px] w-full rounded-xl bg-[#1b6b3e] text-[14px] font-extrabold text-white disabled:opacity-40">{isEn ? 'Confirm and view warranty' : 'تأكيد وعرض الضمان'}</button>
          <button type="button" onClick={onClose} className="mt-2 min-h-[42px] w-full rounded-xl border border-[#dcebe2] text-[12.5px] font-bold text-[#3f5c4d]">{isEn ? 'Close' : 'إغلاق'}</button>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-warranty-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-modal-in flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl">
        {/* Branded header */}
        <div className="relative bg-[#0f4c2c] px-5 pt-4 pb-5 text-white">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15">
                <ShieldCheck className="h-6 w-6 text-[#8fe4b8]" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="incoming-warranty-title" className="text-[16px] font-extrabold">
                    {isEn ? 'Incoming Store Warranty' : 'ضمان وارد من المتجر'}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4e6] px-2 py-0.5 text-[10.5px] font-extrabold text-[#a5560e]">
                    <Clock className="h-3 w-3" />
                    <span>{isEn ? 'Pending Acceptance' : 'بانتظار القبول'}</span>
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#bfe3d0]">
                  {isEn
                    ? 'Review the details carefully before accepting into your warranties.'
                    : 'راجع بيانات الفاتورة والضمان قبل القبول وإضافته إلى ضماناتك.'}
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

          {warranties.length > 1 && (
            <div className="relative mt-3 flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-[12px] font-bold">
              <span>
                {isEn
                  ? `Warranty ${safeIndex + 1} of ${warranties.length} awaiting review`
                  : `ضمان ${safeIndex + 1} من ${warranties.length} بانتظار المراجعة`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => {
                    setActiveIndex((i) => Math.max(0, i - 1));
                    setRejectMode(false);
                  }}
                  aria-label={isEn ? 'Previous warranty' : 'الضمان السابق'}
                  className="grid h-7 w-7 place-items-center rounded-lg bg-white/15 disabled:opacity-40"
                >
                  <PrevIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= warranties.length - 1}
                  onClick={() => {
                    setActiveIndex((i) => Math.min(warranties.length - 1, i + 1));
                    setRejectMode(false);
                  }}
                  aria-label={isEn ? 'Next warranty' : 'الضمان التالي'}
                  className="grid h-7 w-7 place-items-center rounded-lg bg-white/15 disabled:opacity-40"
                >
                  <NextIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Store & Product card */}
          <div className="rounded-2xl border border-[#cce3d5] bg-[#f7fbf8] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#1b6b3e]">
                  <Store className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{warranty.store}</span>
                  <BadgeCheck className="h-4 w-4 shrink-0" />
                </div>
                <h3 className="mt-1 text-[17px] font-extrabold text-[#0f4c2c]">
                  {warranty.product}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#5d786a]">
                  {warranty.brand} · {formatCategory(warranty.category)}
                  {warranty.branch ? ` · ${warranty.branch}` : ''}
                </p>
              </div>
              {warranty.price && (
                <div className="shrink-0 rounded-xl border border-[#dcebe2] bg-white px-3 py-1.5 text-center">
                  <span className="block text-[10px] font-bold text-[#5d786a]">
                    {isEn ? 'Price' : 'السعر'}
                  </span>
                  <span className="text-[14px] font-extrabold tabular-nums text-[#0f4c2c]">
                    {formatSAR(warranty.price)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Product photo + ownership order (v121) — shown BEFORE the
              buyer agrees, so a seller cannot claim to be the first
              owner when the documented trail says otherwise. */}
          {(() => {
            const img = resolveWarrantyProductImage(warranty);
            const isPeer = declarationKind === 'peer_to_peer';
            const order = isPeer ? prospectiveOwnerOrder(warranty) : ownerOrderOf(warranty);
            const pastTransfers = countCompletedTransfers(warranty);
            // v127: service warranties hide the ownership-order box —
            // a service has no owner chain to warn about.
            const showOwner = showsOwnerOrder(warranty);
            return (
              <>
                {img.url && (
                  <div className="overflow-hidden rounded-2xl border border-[#cce3d5] bg-white">
                    <img
                      src={img.url}
                      alt={warranty.product}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-36 w-full object-contain bg-white"
                    />
                  </div>
                )}
                {showOwner && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#d4a63a]/60 bg-[#fdf6e0] p-3.5 text-[12.5px] font-bold leading-relaxed text-[#8a6508]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#a5560e]" />
                  <p>
                    {isEn
                      ? `By accepting, you will be owner #${order} of this product.`
                      : `بقبولك هذا الضمان ستصبح المالك ${ownerOrdinalLabel(order)} لهذا المنتج.`}
                    {pastTransfers > 0 && (
                      <span className="mt-0.5 block font-medium">
                        {isEn
                          ? `Its documented trail shows ${pastTransfers} previous transfer(s) — the current holder is not the first owner.`
                          : `سجلّه الموثّق يوضح ${pastTransfers} عملية نقل سابقة — المالك الحالي ليس المالك الأول.`}
                      </span>
                    )}
                    {isPeer && pastTransfers === 0 && (
                      <span className="mt-0.5 block font-medium">
                        {isEn
                          ? 'Its documented trail shows no previous transfers — the sender is its first owner.'
                          : 'سجلّه الموثّق لا يوضح أي نقل سابق — المرسل هو مالكه الأول.'}
                      </span>
                    )}
                  </p>
                </div>
                )}
              </>
            );
          })()}

          {/* Core verification fields */}
          <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e3efe8] bg-white p-3">
              <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[#5d786a]">
                <Hash className="h-3.5 w-3.5 text-[#1b6b3e]" />
                <span>{isEn ? 'Serial Number / IMEI' : 'الرقم التسلسلي / IMEI'}</span>
              </dt>
              <dd
                className="mt-1 truncate text-start font-mono text-[13px] font-extrabold text-[#0f2e20]"
                dir="ltr"
              >
                {warranty.serialNumber || (isEn ? 'Not specified' : 'غير مسجّل')}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e3efe8] bg-white p-3">
              <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[#5d786a]">
                <Calendar className="h-3.5 w-3.5 text-[#1b6b3e]" />
                <span>{isEn ? 'Warranty Duration' : 'مدة الضمان'}</span>
              </dt>
              <dd className="mt-1 text-[13px] font-extrabold text-[#0f4c2c]">
                {formatWarrantyDuration(warranty)}
              </dd>
              <dd className="mt-0.5 text-[11px] text-[#5d786a]">
                {isEn
                  ? `${formatDate(warranty.purchase)} → ${formatDate(status.endDate)}`
                  : `${formatDate(warranty.purchase)} ← ${formatDate(status.endDate)}`}
              </dd>
              <dd className="mt-0.5 text-[11px] font-bold leading-relaxed text-[#155a34]">
                {formatWarrantyUsage(warranty, isEn ? 'en' : 'ar')}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e3efe8] bg-white p-3">
              <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[#5d786a]">
                <FileText className="h-3.5 w-3.5 text-[#1b6b3e]" />
                <span>{isEn ? 'Invoice No.' : 'رقم الفاتورة'}</span>
              </dt>
              <dd
                className="mt-1 truncate text-start font-mono text-[13px] font-extrabold text-[#0f2e20]"
                dir="ltr"
              >
                {warranty.invoice || '—'}
              </dd>
            </div>

            <div className="rounded-xl border border-[#e3efe8] bg-white p-3">
              <dt className="flex items-center gap-1.5 text-[11px] font-bold text-[#5d786a]">
                <QrCode className="h-3.5 w-3.5 text-[#1b6b3e]" />
                <span>{isEn ? 'ZATCA / Reference' : 'رمز ZATCA / المرجع'}</span>
              </dt>
              <dd
                className="mt-1 truncate text-start font-mono text-[12px] font-bold text-[#0f4c2c]"
                dir="ltr"
              >
                {warranty.vatNumber || warranty.claimCode || warranty.id}
              </dd>
              <dd className="mt-0.5 flex items-center gap-1 text-[10.5px] font-bold text-[#1b6b3e]">
                <ShieldCheck className="h-3 w-3" />
                <span>
                  {warranty.vatNumber
                    ? isEn
                      ? `Ref: ${warranty.claimCode || warranty.id}`
                      : `المرجع: ${warranty.claimCode || warranty.id}`
                    : isEn
                      ? 'Digital Store Reference'
                      : 'مرجع متجر رقمي موثق'}
                </span>
              </dd>
            </div>
          </dl>


          {/* Full establishment + invoice details sent to the customer */}
          <div className="rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3.5 py-3 text-[12px] leading-relaxed text-[#3f5c4d]">
            <p className="inline-flex items-center gap-1 rounded-full bg-[#1b6b3e] px-2.5 py-1 text-[11px] font-extrabold text-white"><ShieldCheck className="h-3.5 w-3.5" />{isEn ? 'Verified electronic warranty from the establishment' : 'ضمان إلكتروني موثق من المنشأة'}</p>
            <p className="mt-2 text-[16px] font-extrabold text-[#0f4c2c]">{warranty.product}{warranty.brand ? ` · ${warranty.brand}` : ''}{warranty.partNumber ? ` · ${warranty.partNumber}` : ''}</p>
            <p className="font-extrabold text-[#0f4c2c]">{isEn ? 'Establishment & full invoice' : 'بيانات المنشأة والفاتورة كاملة'}</p>
            <p>{warranty.store}{warranty.vatNumber ? ` · ${isEn ? 'VAT' : 'الرقم الضريبي'} ${warranty.vatNumber}` : ''}{warranty.merchantCR ? ` · ${isEn ? 'CR' : 'السجل التجاري'} ${warranty.merchantCR}` : ''}</p>
            {(warranty.merchantCity || warranty.merchantAddress) && <p>{[warranty.merchantCity, warranty.merchantAddress].filter(Boolean).join(' — ')}</p>}
            {(warranty.issuedByName || warranty.issuedByStaffId || warranty.issuedByRole) && <p>{isEn ? 'Issued by: ' : 'أصدره: '}{[warranty.issuedByName, warranty.issuedByRole, warranty.issuedByStaffId ? `${isEn ? 'Staff ID' : 'رقم الموظف'} ${warranty.issuedByStaffId}` : ''].filter(Boolean).join(' · ')}</p>}
            {warranty.storePhone && <p dir="ltr" className="text-start">{warranty.storePhone}</p>}
            {warranty.warrantyTerms && <p><strong className="text-[#0f4c2c]">{isEn ? 'Warranty terms: ' : 'شروط الضمان: '}</strong>{warranty.warrantyTerms}</p>}
            {(warranty.quantity || warranty.taxAmount) && <p>{warranty.quantity ? `${isEn ? 'Quantity' : 'الكمية'} ${warranty.quantity}` : ''}{warranty.quantity && warranty.taxAmount ? ' · ' : ''}{warranty.taxAmount ? `${isEn ? 'VAT amount' : 'قيمة الضريبة'} ${warranty.taxAmount}` : ''}</p>}
            <button type="button" onClick={() => setShowVerifyCode(!showVerifyCode)} className="mt-2 min-h-[40px] rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-extrabold text-[#0f4c2c]">{isEn ? 'Show digital verification code' : 'عرض رمز التحقق الرقمي'}</button>
            {showVerifyCode && <p dir="ltr" className="mt-1.5 break-all text-start font-mono text-[11.5px] font-bold text-[#0f4c2c]">{warranty.claimCode || warranty.id}</p>}
          </div>

          {warranty.notes && (
            <div className="rounded-xl border border-[#e8f2ec] bg-[#fafdfb] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#3f5c4d]">
              <strong className="text-[#0f4c2c]">{isEn ? 'Terms & Notes: ' : 'ملاحظات وشروط المتجر: '}</strong>
              {warranty.notes}
            </div>
          )}

          {/* Rejection reason form */}
          {rejectMode && (
            <div className="rounded-2xl border border-[#f5c2c7] bg-[#fff5f5] p-4 space-y-3">
              <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#b42318]">
                <ShieldAlert className="h-4.5 w-4.5 shrink-0" />
                <span>
                  {isEn ? 'Select rejection / mismatch reason' : 'اختر سبب الرفض / عدم المطابقة'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {REJECTION_PRESETS.map((preset) => {
                  const selected = selectedPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPreset(preset.id)}
                      className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-start text-[12px] font-bold transition-colors ${
                        selected
                          ? 'border-[#c84b4b] bg-[#c84b4b] text-white'
                          : 'border-[#f2d0d0] bg-white text-[#7a2323] hover:bg-[#fceeee]'
                      }`}
                    >
                      {isEn ? preset.en : preset.ar}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="rejection-custom-note"
                  className="mb-1 block text-[11.5px] font-bold text-[#7a2323]"
                >
                  {isEn ? 'Additional details (optional)' : 'تفاصيل إضافية (اختياري)'}
                </label>
                <input
                  id="rejection-custom-note"
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Received a different color or capacity...'
                      : 'مثال: استلمت جهازاً بسعة أو رقم مختلف...'
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#f2c6c6] bg-white px-3 text-[12.5px] text-[#0f2e20] outline-none focus:border-[#c84b4b]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c84b4b] px-4 text-[13px] font-bold text-white hover:bg-[#a93b3b]"
                >
                  <XCircle className="h-4 w-4" />
                  <span>{isEn ? 'Confirm Rejection' : 'تأكيد الرفض وتسجيل السبب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectMode(false)}
                  className="min-h-[42px] rounded-xl border border-[#dcebe2] bg-white px-4 text-[12.5px] font-bold text-[#3f5c4d] hover:bg-[#f7fbf8]"
                >
                  {isEn ? 'Cancel' : 'تراجع'}
                </button>
              </div>
            </div>
          )}

          {/* Mandatory legal declaration (ب/ج) before acceptance */}
          {!rejectMode && (
            <DeclarationConsent
              texts={[
                declarationKind === 'peer_to_peer'
                  ? buildPeerDeclarationText(warranty)
                  : buildCustomerDeclarationText(warranty),
              ]}
              checked={declarationChecked}
              onChange={setDeclarationChecked}
              isEn={isEn}
            />
          )}

          {/* Decision tip */}
          {!rejectMode && (
            <div className="flex items-start gap-2 rounded-xl border border-[#e3efe8] bg-[#f4f7f5] px-3 py-2 text-[11.5px] text-[#3f5c4d]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1b6b3e]" />
              <span>
                {isEn
                  ? 'Accepting adds this warranty to My Warranties as "Accepted & Verified". Rejecting records the reason and keeps it out of active warranties.'
                  : 'عند القبول ينتقل الضمان فوراً إلى «ضماناتي» بحالة «مقبول وموثّق». وعند الرفض يُسجّل السبب ويبقى خارج الضمانات السارية.'}
              </span>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="border-t border-[#dcebe2] bg-[#f7fbf8] p-4">
          {!rejectMode && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => { if (declarationChecked && (!phoneGate || phoneCheck.ok)) onAccept(warranty, phoneCheck.entered || normalizePhone(accountPhone), declarationKind === 'peer_to_peer' ? buildPeerDeclarationText(warranty) : buildCustomerDeclarationText(warranty)); }}
                disabled={!declarationChecked || (phoneGate && !phoneCheck.ok)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1b6b3e] px-4 text-[13.5px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#155a34] disabled:opacity-40"
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                <span>{isEn ? 'Accept Warranty' : 'قبول الضمان'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRejectMode(true)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#f2c6c6] bg-white px-4 text-[13.5px] font-extrabold text-[#c84b4b] transition-colors hover:bg-[#fff5f5]"
              >
                <XCircle className="h-4.5 w-4.5" />
                <span>{isEn ? 'Reject / Mismatch' : 'رفض / غير مطابق'}</span>
              </button>
            </div>
          )}

          {canReturnToMerchant && onReturnToMerchant && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onReturnToMerchant();
              }}
              className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12.5px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee] ${
                rejectMode ? '' : 'mt-2.5'
              }`}
            >
              <BackIcon className="h-4 w-4 text-[#1b6b3e]" />
              <span>{isEn ? 'Back to Merchant' : 'رجوع للتاجر'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
