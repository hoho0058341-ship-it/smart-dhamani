import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, PhoneCall, ShieldAlert, X } from 'lucide-react';
import type { MinistryReportContext, MinistryViolationType } from '../types/warranty';
import { generateMinistryComplaintText } from '../utils/zatcaDecoder';
import { currentBalaghTijariHref } from '../utils/balaghTijari';
import { useLanguage } from '../i18n';

interface MinistryReportModalProps {
  isOpen: boolean;
  context: MinistryReportContext | null;
  customerName?: string;
  customerPhone?: string;
  onClose: () => void;
  onCopied?: () => void;
}

const VIOLATION_KEYS: MinistryViolationType[] = [
  'suspicious_invoice',
  'duplicate_invoice',
  'repeated_fault',
  'warranty_refusal',
  'other',
];

export const MinistryReportModal: React.FC<MinistryReportModalProps> = ({
  isOpen,
  context,
  customerName,
  customerPhone,
  onClose,
  onCopied,
}) => {
  const { t, lang, formatDate } = useLanguage();
  const [violationType, setViolationType] = useState<MinistryViolationType>('suspicious_invoice');
  const [store, setStore] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [invoice, setInvoice] = useState('');
  const [details, setDetails] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !context) return;
    setViolationType(context.violationType || 'suspicious_invoice');
    setStore(context.store || '');
    setVatNumber(context.vatNumber || '');
    setInvoice(context.invoice || '');
    setDetails(context.details || '');
    setCopied(false);
  }, [isOpen, context]);

  const reportText = useMemo(() => {
    return generateMinistryComplaintText(
      {
        store,
        product: context?.product,
        vatNumber,
        invoice,
        serialNumber: context?.serialNumber,
        purchaseDateFormatted: context?.purchaseDate ? formatDate(context.purchaseDate) : undefined,
        violationType,
        issue: details,
        customerName,
        customerPhone,
      },
      lang
    );
  }, [store, context, vatNumber, invoice, violationType, details, customerName, customerPhone, lang, formatDate]);

  if (!isOpen) return null;

  // Opens the installed «بلاغ تجاري» app on Android; if it is not installed,
  // the official ministry page opens instead (see utils/balaghTijari).
  const balaghHref = currentBalaghTijariHref();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = reportText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.ministry.modalTitle}
    >
      <div className="animate-modal-in flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[22px] border border-[#dcebe2] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-[#c84b4b] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold">{t.ministry.modalTitle}</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-white/85">{t.ministry.modalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="shrink-0 rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
                {t.ministry.storeLabel}
              </label>
              <input
                type="text"
                value={store}
                onChange={(e) => setStore(e.target.value)}
                className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-sm text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
                {t.ministry.invoiceLabel}
              </label>
              <input
                type="text"
                value={invoice}
                onChange={(e) => setInvoice(e.target.value)}
                dir="ltr"
                className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 font-mono text-sm text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
                {t.ministry.vatLabel}
              </label>
              <input
                type="text"
                value={vatNumber}
                onChange={(e) => setVatNumber(e.target.value)}
                dir="ltr"
                className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 font-mono text-sm text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
                {t.ministry.violationLabel}
              </label>
              <select
                value={violationType}
                onChange={(e) => setViolationType(e.target.value as MinistryViolationType)}
                className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-sm text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              >
                {VIOLATION_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t.ministry.violations[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
              {t.ministry.notesLabel}
            </label>
            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={t.ministry.notesPlaceholder}
              className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-sm text-[#0f2e20] focus:border-[#198754] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3f5c4d]">
              {t.ministry.previewLabel}
            </label>
            <textarea
              readOnly
              value={reportText}
              rows={8}
              className="w-full resize-none rounded-xl border border-[#dcebe2] bg-[#f4faf6] p-3 text-xs leading-relaxed text-[#0f2e20]"
            />
          </div>
        </div>

        <div className="border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0f5132] px-3 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#0b3d26]"
            >
              {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span>{copied ? t.ministry.copiedReport : t.ministry.copyReport}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await handleCopy();
                if (balaghHref.startsWith('intent:')) {
                  window.location.href = balaghHref;
                } else {
                  window.open(balaghHref, '_blank', 'noopener,noreferrer');
                }
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#198754] px-3 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#146c43]"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>{lang === 'ar' ? 'فتح تطبيق بلاغ تجاري' : 'Open Balagh Tijari app'}</span>
            </button>
            <a
              href="tel:1900"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#c84b4b] px-3 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#a93b3b]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span>{t.ministry.call1900}</span>
            </a>
          </div>
          <p className="mt-2.5 text-center text-[11.5px] leading-relaxed text-[#5d786a]">
            {lang === 'ar'
              ? 'يُنسخ نص البلاغ تلقائياً ويُفتح تطبيق «بلاغ تجاري» الرسمي على جوالك، وإن لم يكن مثبّتاً تُفتح صفحة الوزارة الرسمية لتحميله. أو اتصل على 1900.'
              : 'The report text is copied and the official Balagh Tijari app opens on your phone; if it is not installed, the ministry official page opens to download it. Or call 1900.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-2.5 min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-white px-4 py-2.5 text-sm font-bold text-[#3f5c4d] transition hover:bg-[#f4faf6]"
          >
            {t.nav.close}
          </button>
        </div>
      </div>
    </div>
  );
};
