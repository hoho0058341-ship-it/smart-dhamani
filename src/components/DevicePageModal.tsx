import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarClock,
  FilePlus2,
  FileText,
  History,
  ImagePlus,
  Megaphone,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { Claim, MerchantOffer, Warranty, WarrantyStatusInfo } from '../types/warranty';
import {
  buildClaimWhatsAppUrl,
  buildDeviceTimeline,
  expiryMilestone,
  relatedOffersForWarranty,
} from '../utils/deviceExtras';
import { getTodayISODate, isTransferredOut } from '../utils/warrantyLogic';
import { ownerBadgeText, ownerOrderOf, ownershipHistory, showsOwnerOrder } from '../utils/ownerOrder';
import {
  getProductImageSectors,
  resolveWarrantyProductImage,
  useProductImageLibraryRevision,
  type ProductImageEntry,
} from '../utils/productImages';
import { InvoiceViewModal } from './InvoiceViewModal';
import { VerificationBadge } from './VerificationBadge';
import { useLanguage } from '../i18n';

interface DevicePageModalProps {
  warranty: Warranty;
  status: WarrantyStatusInfo;
  claims: Claim[];
  offers: MerchantOffer[];
  onClose: () => void;
  onStartClaim: (warranty: Warranty) => void;
  onOpenTransfer: (warranty: Warranty) => void;
  onOpenOffers: () => void;
  onOpenDetails: (warranty: Warranty) => void;
  onChangeProductImage?: (warranty: Warranty, entry: ProductImageEntry | null) => void;
}

/**
 * Unified device page (v115): one place per device that gathers the
 * warranty, its invoice, the full maintenance/claims timeline, the
 * offers of the same store, and the claim / transfer / WhatsApp-share
 * actions — same royal green/gold identity, folded and unfolded.
 */
export function DevicePageModal({
  warranty,
  status,
  claims,
  offers,
  onClose,
  onStartClaim,
  onOpenTransfer,
  onOpenOffers,
  onOpenDetails,
  onChangeProductImage,
}: DevicePageModalProps) {
  const { lang, formatDate, formatRemaining, formatSAR, formatClaimStatus, formatServiceStatus } =
    useLanguage();
  const ar = lang === 'ar';
  const [showInvoice, setShowInvoice] = useState(false);
  const [waIssue, setWaIssue] = useState('');
  const [showImagePicker, setShowImagePicker] = useState(false);
  useProductImageLibraryRevision();
  const productImage = resolveWarrantyProductImage(warranty);
  const ownerOrder = ownerOrderOf(warranty);
  const ownership = ownershipHistory(warranty);

  const milestone = status.key === 'expired' ? null : expiryMilestone(status.remainDays);
  const timeline = useMemo(() => buildDeviceTimeline(warranty, claims), [warranty, claims]);
  const related = useMemo(
    () => relatedOffersForWarranty(warranty, offers, getTodayISODate()),
    [warranty, offers]
  );
  const transferredOut = isTransferredOut(warranty);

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
        aria-label={ar ? 'صفحة الجهاز' : 'Device page'}
        className="animate-modal-in flex max-h-[88vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[#d4a63a]/50 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#dcebe2] bg-gradient-to-l from-[#0f4c2c] to-[#155a34] px-5 py-4">
          <div className="min-w-0">
            <h2 className="break-words text-[17px] font-extrabold text-white">{warranty.product}</h2>
            <p className="mt-0.5 break-words text-[12.5px] font-medium text-[#cfe8d8]">
              {warranty.brand} · {warranty.store}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-bold text-white">
                <CalendarClock className="h-3.5 w-3.5" />
                {formatRemaining(status)}
              </span>
              {showsOwnerOrder(warranty) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#d4a63a] px-2.5 py-1 text-[11.5px] font-extrabold text-[#0f2e20]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {ownerBadgeText(ownerOrder, ar ? 'ar' : 'en')}
                </span>
              )}
              <VerificationBadge warranty={warranty} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ar ? 'إغلاق' : 'Close'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/85 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {milestone && (
            <p className="mb-3 flex items-center gap-2 rounded-xl border border-[#e8c38e] bg-[#fffaf2] px-3 py-2 text-[12.5px] font-bold text-[#8a6508]">
              <CalendarClock className="h-4 w-4 shrink-0" />
              {ar
                ? `تنبيه انتهاء: باقي ${status.remainDays} يوم على انتهاء الضمان (مرحلة ${milestone} يوم) — ينتهي ${formatDate(status.endDate)}`
                : `Expiry alert: ${status.remainDays} days left (stage ${milestone}) — ends ${formatDate(status.endDate)}`}
            </p>
          )}

          {/* Product photo (v121) */}
          <section className="mb-3 rounded-2xl border border-[#e3efe8] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <ImagePlus className="h-4 w-4 text-[#1b6b3e]" />
              {ar ? 'صورة المنتج' : 'Product photo'}
            </h3>
            {productImage.url ? (
              <div className="overflow-hidden rounded-xl border border-[#e3efe8] bg-[#f7fbf8]">
                <img
                  src={productImage.url}
                  alt={warranty.product}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-40 w-full object-contain bg-white"
                />
                <p className="px-3 py-1.5 text-[11px] font-bold text-[#5d786a]">
                  {productImage.explicit
                    ? ar
                      ? 'صورة محفوظة مع هذا الضمان وتنتقل معه عند النقل.'
                      : 'Saved with this warranty and travels with it on transfer.'
                    : ar
                      ? 'صورة مقترحة من مكتبة المنتجات حسب اسم المنتج.'
                      : 'Suggested from the product library by product name.'}
                </p>
              </div>
            ) : (
              <p className="py-1 text-[12px] text-[#5d786a]">
                {ar
                  ? 'لا توجد صورة محفوظة لهذا المنتج بعد — اختر صورة من المكتبة لتثبيتها على الضمان.'
                  : 'No photo saved for this product yet — pick one from the library to pin it to the warranty.'}
              </p>
            )}
            {onChangeProductImage && !transferredOut && (
              <button
                type="button"
                onClick={() => setShowImagePicker((v) => !v)}
                className="mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#d4a63a]/60 bg-[#fffaf2] px-3 text-[12.5px] font-extrabold text-[#0f4c2c] hover:bg-[#fff3d9]"
              >
                <ImagePlus className="h-4 w-4 text-[#a5560e]" />
                {ar ? 'تغيير الصورة' : 'Change photo'}
              </button>
            )}
            {showImagePicker && onChangeProductImage && (
              <div className="mt-3 max-h-72 space-y-3 overflow-y-auto rounded-xl border border-[#e3efe8] bg-[#f7fbf8] p-2.5">
                {getProductImageSectors().map((sector) => (
                  <div key={sector.id}>
                    <p className="mb-1.5 text-[11.5px] font-extrabold text-[#0f4c2c]">{sector.name}</p>
                    <div className="grid grid-cols-4 gap-2">
                      {sector.products.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            onChangeProductImage(warranty, entry);
                            setShowImagePicker(false);
                          }}
                          className={`overflow-hidden rounded-lg border bg-white text-center ${
                            warranty.productImageId === entry.id
                              ? 'border-[#d4a63a] ring-2 ring-[#d4a63a]/60'
                              : 'border-[#e3efe8] hover:border-[#b7d6c4]'
                          }`}
                        >
                          <img
                            src={entry.imageUrl}
                            alt={entry.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="h-14 w-full object-contain bg-white"
                          />
                          <span className="block truncate px-1 py-1 text-[10px] font-bold text-[#0f2e20]">
                            {entry.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {productImage.explicit && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeProductImage(warranty, null);
                      setShowImagePicker(false);
                    }}
                    className="min-h-[38px] w-full rounded-[10px] border border-[#f5c2c7] bg-[#fff5f5] px-3 text-[12px] font-bold text-[#b42318]"
                  >
                    {ar ? 'إزالة الصورة المحفوظة' : 'Remove saved photo'}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Ownership trail (v121): dates only — no previous-owner identities.
              v127: hidden entirely for service warranties (no ownership chain). */}
          {showsOwnerOrder(warranty) && (
          <section className="mb-3 rounded-2xl border border-[#e3efe8] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <Users className="h-4 w-4 text-[#1b6b3e]" />
              {ar ? 'سجل الملكية' : 'Ownership record'}
            </h3>
            <p className="text-[12.5px] font-bold text-[#0f2e20]">
              {ownerBadgeText(ownerOrder, ar ? 'ar' : 'en')}
              {ownership.length > 0 && (
                <span className="font-medium text-[#5d786a]">
                  {' '}
                  · {ar ? `انتقل هذا الضمان ${ownership.length} مرة` : `transferred ${ownership.length} time(s)`}
                </span>
              )}
            </p>
            {ownership.length > 0 ? (
              <ol className="mt-2 space-y-1.5">
                {ownership.map((h) => (
                  <li
                    key={`${h.transferredAt}-${h.resultingOrder}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#f7fbf8] px-2.5 py-1.5 text-[11.5px] font-bold text-[#3f5c4d]"
                  >
                    <span>
                      {ar ? `الانتقال إلى المالك ${ownerBadgeText(h.resultingOrder, 'ar').replace('أنت ', '')}` : `Transfer to owner #${h.resultingOrder}`}
                    </span>
                    <span className="tabular-nums">{formatDate(h.transferredAt)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-1 text-[11.5px] text-[#5d786a]">
                {ar
                  ? 'لم ينتقل هذا الضمان من قبل — أنت أول مالك موثّق له.'
                  : 'This warranty was never transferred — you are its first documented owner.'}
              </p>
            )}
          </section>
          )}

          {/* Invoice */}
          <section className="rounded-2xl border border-[#e3efe8] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <ReceiptText className="h-4 w-4 text-[#a5560e]" />
              {ar ? 'بيانات الفاتورة' : 'Invoice details'}
            </h3>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
              <div>
                <dt className="text-[#5d786a]">{ar ? 'رقم الفاتورة' : 'Invoice no.'}</dt>
                <dd className="font-bold text-[#0f2e20]">{warranty.invoice || '—'}</dd>
              </div>
              <div>
                <dt className="text-[#5d786a]">{ar ? 'تاريخ الشراء' : 'Purchase date'}</dt>
                <dd className="font-bold tabular-nums text-[#0f2e20]">{formatDate(warranty.purchase)}</dd>
              </div>
              <div>
                <dt className="text-[#5d786a]">{ar ? 'تاريخ الانتهاء' : 'Expiry date'}</dt>
                <dd className="font-bold tabular-nums text-[#0f2e20]">{formatDate(status.endDate)}</dd>
              </div>
              {warranty.price ? (
                <div>
                  <dt className="text-[#5d786a]">{ar ? 'السعر' : 'Price'}</dt>
                  <dd className="font-bold tabular-nums text-[#0f2e20]">{formatSAR(warranty.price)}</dd>
                </div>
              ) : null}
              {warranty.serialNumber ? (
                <div className="col-span-2">
                  <dt className="text-[#5d786a]">{ar ? 'الرقم التسلسلي' : 'Serial number'}</dt>
                  <dd className="break-all font-bold text-[#0f2e20]" dir="ltr">{warranty.serialNumber}</dd>
                </div>
              ) : null}
            </dl>
            <button
              type="button"
              onClick={() => setShowInvoice(true)}
              className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[12px] border border-[#d4a63a]/60 bg-[#fffaf2] px-3 text-[12.5px] font-extrabold text-[#0f4c2c] hover:bg-[#fff3d9]"
            >
              <FileText className="h-4 w-4 text-[#a5560e]" />
              {ar ? 'عرض الفاتورة' : 'View invoice'}
            </button>
          </section>

          {/* Maintenance & claims timeline */}
          <section className="mt-3 rounded-2xl border border-[#e3efe8] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <History className="h-4 w-4 text-[#1b6b3e]" />
              {ar ? 'سجل الصيانة والمطالبات' : 'Maintenance & claims history'}
            </h3>
            {timeline.length === 0 ? (
              <p className="py-2 text-center text-[12px] text-[#5d786a]">
                {ar ? 'لا مطالبات أو صيانة مسجلة لهذا الجهاز بعد.' : 'No claims or maintenance recorded for this device yet.'}
              </p>
            ) : (
              <ol className="space-y-2.5">
                {timeline.map((entry) => (
                  <li key={entry.id} className="rounded-xl bg-[#f7fbf8] px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                          entry.kind === 'claim'
                            ? 'bg-[#e8f5ee] text-[#0f4c2c]'
                            : 'bg-[#fff4e6] text-[#a5560e]'
                        }`}
                      >
                        <Wrench className="h-3 w-3" />
                        {entry.kind === 'claim'
                          ? ar
                            ? 'مطالبة صيانة'
                            : 'Maintenance claim'
                          : ar
                            ? 'سجل صيانة'
                            : 'Service record'}
                      </span>
                      <span className="tabular-nums text-[#5d786a]">{formatDate(entry.date)}</span>
                      {entry.refNumber && (
                        <span className="font-mono text-[#5d786a]" dir="ltr">{entry.refNumber}</span>
                      )}
                      {entry.status && (
                        <span className="text-[#155a34]">
                          {entry.kind === 'claim'
                            ? (() => {
                                try {
                                  return formatClaimStatus(entry.status as never);
                                } catch {
                                  return entry.status;
                                }
                              })()
                            : (() => {
                                try {
                                  return formatServiceStatus(entry.status as never);
                                } catch {
                                  return entry.status;
                                }
                              })()}
                        </span>
                      )}
                    </div>
                    {entry.description && (
                      <p className="mt-1 break-words text-[12.5px] font-medium text-[#0f2e20]">{entry.description}</p>
                    )}
                    {entry.reply && (
                      <p className="mt-1 break-words rounded-lg bg-white px-2 py-1.5 text-[12px] text-[#3f5c4d]">
                        <span className="font-bold text-[#0f4c2c]">{ar ? 'رد المنشأة: ' : 'Store reply: '}</span>
                        {entry.reply}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Related offers */}
          {related.length > 0 && (
            <section className="mt-3 rounded-2xl border border-[#e3efe8] p-3.5">
              <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
                <Megaphone className="h-4 w-4 text-[#1b6b3e]" />
                {ar ? 'عروض هذا المتجر' : 'Offers from this store'}
              </h3>
              <ul className="space-y-2">
                {related.map((offer) => (
                  <li key={offer.id} className="rounded-xl bg-[#f7fbf8] px-3 py-2">
                    <p className="text-[12.5px] font-bold text-[#0f2e20]">{offer.title}</p>
                    <p className="text-[11.5px] tabular-nums text-[#5d786a]">
                      {ar ? 'الكود: ' : 'Code: '}
                      <span className="font-mono font-bold" dir="ltr">{offer.promoCode}</span>
                      {offer.validUntil
                        ? ` · ${ar ? 'ساري حتى' : 'valid until'} ${formatDate(offer.validUntil)}`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={onOpenOffers}
                className="mt-2.5 min-h-[38px] w-full rounded-[12px] border border-[#dcebe2] bg-white px-3 text-[12.5px] font-bold text-[#0f4c2c] hover:bg-[#f4f7f5]"
              >
                {ar ? 'فتح كل العروض' : 'Open all offers'}
              </button>
            </section>
          )}

          {/* WhatsApp claim share (optional side channel) */}
          <section className="mt-3 rounded-2xl border border-[#e3efe8] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0f4c2c]">
              <MessageCircle className="h-4 w-4 text-[#1b6b3e]" />
              {ar ? 'مشاركة مطالبة عبر واتساب (اختياري)' : 'Share a claim via WhatsApp (optional)'}
            </h3>
            <textarea
              value={waIssue}
              onChange={(e) => setWaIssue(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder={ar ? 'اكتب وصف العطل هنا…' : 'Describe the issue here…'}
              className="w-full rounded-xl border border-[#dcebe2] px-3 py-2 text-[12.5px] text-[#0f2e20] outline-none focus:border-[#1b6b3e]"
            />
            <a
              href={buildClaimWhatsAppUrl(warranty, waIssue, ar ? 'ar' : 'en')}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#1faa55] px-3 text-[12.5px] font-extrabold text-white hover:bg-[#178a44]"
            >
              <MessageCircle className="h-4 w-4" />
              {warranty.storePhone
                ? ar
                  ? 'إرسال إلى رقم المنشأة المحفوظ'
                  : 'Send to the saved store number'
                : ar
                  ? 'مشاركة واتساب — اختر جهة الاتصال'
                  : 'Share via WhatsApp — pick a contact'}
            </a>
            <p className="mt-1.5 text-[11px] text-[#5d786a]">
              {ar
                ? 'هذه مشاركة اختيارية؛ مطالبة التطبيق الرسمية من زر «طلب صيانة» بالأسفل وتصل المنشأة داخل النظام.'
                : 'This share is optional; the official in-app claim is the “Request maintenance” button below.'}
            </p>
          </section>

          {/* Actions */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onStartClaim(warranty)}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[12px] bg-[#1b6b3e] px-3 text-[13px] font-extrabold text-white hover:bg-[#155a34]"
            >
              <FilePlus2 className="h-4 w-4" />
              {ar ? 'طلب صيانة' : 'Request maintenance'}
            </button>
            <button
              type="button"
              disabled={transferredOut}
              onClick={() => onOpenTransfer(warranty)}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-[12px] border border-[#dcebe2] bg-white px-3 text-[13px] font-bold text-[#0f4c2c] hover:bg-[#f4f7f5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeftRight className="h-4 w-4" />
              {ar ? 'نقل الضمان' : 'Transfer warranty'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenDetails(warranty)}
            className="mt-2.5 min-h-[42px] w-full rounded-[12px] border border-[#dcebe2] bg-white px-3 text-[12.5px] font-bold text-[#0f4c2c] hover:bg-[#f4f7f5]"
          >
            {ar ? 'التفاصيل الكاملة للضمان' : 'Full warranty details'}
          </button>
        </div>
      </div>
      {showInvoice && <InvoiceViewModal warranty={warranty} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}
