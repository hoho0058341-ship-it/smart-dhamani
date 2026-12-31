import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeftRight, Check, Copy, MessageCircle, QrCode, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { PendingTransferRecord, Warranty } from '../types/warranty';
import { buildTransferAcceptUrl, buildWhatsAppTransferUrl } from '../utils/transferLink';
import { formatWarrantyUsage } from '../utils/warrantyLogic';
import { useLanguage } from '../i18n';
import { buildPeerDeclarationText } from '../utils/declaration';
import { DeclarationConsent } from './DeclarationConsent';

interface GenerateTransferModalProps {
  isOpen: boolean;
  warranty: Warranty | null;
  transferRecord: PendingTransferRecord | null;
  /** Products from the same invoice; >1 shows a one-product choice first. */
  siblings?: Warranty[];
  selectedWarrantyId?: string | null;
  onSelectProduct?: (warranty: Warranty) => void;
  onConfirmSelection?: (declarationText: string) => void;
  onCancelTransfer?: (warranty: Warranty) => void;
  onRegenerate: (warranty: Warranty) => void;
  onClose: () => void;
  onCopied?: () => void;
}

export const GenerateTransferModal: React.FC<GenerateTransferModalProps> = ({
  isOpen,
  warranty,
  transferRecord,
  siblings = [],
  selectedWarrantyId,
  onSelectProduct,
  onConfirmSelection,
  onCancelTransfer,
  onRegenerate,
  onClose,
  onCopied,
}) => {
  const { t, formatDate, lang } = useLanguage();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [waOpening, setWaOpening] = useState(false);
  // Sender legal declaration consent: never pre-checked or remembered.
  const [declarationChecked, setDeclarationChecked] = useState(false);
  useEffect(() => { setDeclarationChecked(false); }, [isOpen, warranty?.id, transferRecord?.code]);

  useEffect(() => { setWaOpening(false); }, [isOpen, transferRecord?.code]);

  useEffect(() => {
    if (!isOpen || !warranty || !transferRecord) {
      setQrDataUrl('');
      return;
    }
    // QR carries the accept link with the existing DHM-TR code only;
    // claiming still goes through transfers/{code} one-time rules.
    const payload = buildTransferAcceptUrl(transferRecord.code);

    let active = true;
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: { dark: '#0f4c2c', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [isOpen, warranty, transferRecord]);

  if (!isOpen || !warranty) return null;

  // Same-invoice products: choose exactly ONE product to transfer.
  // No code exists yet in this phase, so nothing moves or hides.
  if (!transferRecord) {
    const ar = lang === 'ar';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/55 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label={t.transfer.modalTitle}>
        <div className="animate-modal-in w-full max-w-md overflow-hidden rounded-[22px] border border-[#dcebe2] bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15"><ArrowLeftRight className="h-5 w-5" /></span>
              <div>
                <h3 className="text-base font-extrabold">{t.transfer.modalTitle}</h3>
                <p className="mt-0.5 text-xs text-white/80">{siblings.length > 1 ? (ar ? 'اختر المنتج الذي تريد نقله فقط' : 'Choose the one product to transfer') : warranty.product}</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label={t.nav.close} className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"><X className="h-5 w-5" /></button>
          </div>
          <div className="max-h-[calc(100dvh-7rem)] space-y-3 overflow-y-auto p-4">
            {siblings.length > 1 && (
            <p className="text-xs leading-relaxed text-[#3f5c4d]">
              {ar
                ? `هذه الفاتورة فيها ${siblings.length} منتجات. سيُنشأ كود نقل للمنتج المختار فقط، وباقي المنتجات تبقى عندك سارية دون أي تغيير.`
                : `This invoice has ${siblings.length} products. A transfer code is created for the chosen product only; the rest stay active with you.`}
            </p>
            )}
            {siblings.length > 1 && (
            <div className="space-y-2" role="radiogroup" aria-label={ar ? 'اختيار منتج النقل' : 'Transfer product choice'}>
              {siblings.map((item) => {
                const selected = (selectedWarrantyId ?? warranty.id) === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectProduct?.(item)}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-start transition ${selected ? 'border-[#1b6b3e] bg-[#e8f5ee]' : 'border-[#dcebe2] bg-white hover:bg-[#f7fbf8]'}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-[#1b6b3e] bg-[#1b6b3e] text-white' : 'border-[#b9d4c4] text-transparent'}`}><Check className="h-3 w-3" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-[#0f2e20]">{item.product}</span>
                      <span className="mt-0.5 block text-[11px] text-[#5d786a]">
                        {item.serialNumber ? <span dir="ltr" className="font-mono">{item.serialNumber}</span> : (ar ? 'بدون رقم تسلسلي' : 'No serial')}
                        {item.price ? <span dir="ltr" className="tabular-nums"> · {item.price} SAR</span> : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            )}
            <DeclarationConsent
              texts={[buildPeerDeclarationText(warranty)]}
              checked={declarationChecked}
              onChange={setDeclarationChecked}
              isEn={!ar}
            />
            <button type="button" disabled={!declarationChecked} onClick={() => { if (declarationChecked) onConfirmSelection?.(buildPeerDeclarationText(warranty)); }} className="w-full rounded-xl bg-[#1b6b3e] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#155a34] disabled:cursor-not-allowed disabled:opacity-40">
              {siblings.length > 1
                ? (ar ? 'إنشاء كود نقل للمنتج المختار فقط' : 'Create transfer code for the chosen product only')
                : (ar ? 'موافق — إنشاء كود النقل' : 'I agree — create transfer code')}
            </button>
            <button type="button" onClick={onClose} className="w-full rounded-xl border border-[#dcebe2] bg-white px-4 py-2.5 text-sm font-bold text-[#3f5c4d] hover:bg-[#f4f7f5]">{t.nav.cancel}</button>
          </div>
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(transferRecord.code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = transferRecord.code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.transfer.modalTitle}
    >
      <div className="animate-modal-in w-full max-w-md overflow-hidden rounded-[22px] border border-[#dcebe2] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ArrowLeftRight className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold">{t.transfer.modalTitle}</h3>
              <p className="mt-0.5 text-xs text-white/80">{warranty.product}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[calc(100dvh-7rem)] space-y-3 overflow-y-auto p-4 text-center">
          <p className="text-xs leading-relaxed text-[#3f5c4d]">{t.transfer.modalSubtitle}</p>

          <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-2xl border-2 border-[#dcebe2] bg-[#f7fbf8] p-2">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={transferRecord.code} className="h-full w-full rounded-xl object-contain" />
            ) : (
              <QrCode className="h-16 w-16 text-[#1b6b3e]" />
            )}
          </div>

          <div className="rounded-2xl border border-[#dcebe2] bg-[#f4f7f5] p-3">
            <span className="block text-[11px] font-bold text-[#5d786a]">{t.transfer.codeLabel}</span>
            <div className="mt-1 flex items-center justify-center gap-2">
              <span dir="ltr" className="whitespace-nowrap font-mono text-[13px] font-extrabold tracking-tight text-[#0f4c2c] sm:text-sm">
                {transferRecord.code}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0f4c2c] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#0a3820]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? t.nav.copied : t.nav.copy}</span>
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[#5d786a]">
              {t.transfer.expiresLabel}: {formatDate(transferRecord.expiresAt.slice(0, 10))}
            </p>
          </div>

          <details className="rounded-xl border border-[#c2dccd] bg-[#e8f5ee]/60 px-3 py-2 text-start text-xs text-[#0f4c2c]">
            <summary className="flex cursor-pointer items-center gap-2 font-bold">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t.transfer.originalFp}</span>
              <span dir="ltr" className="min-w-0 flex-1 truncate font-mono text-[11px] font-normal">
                {transferRecord.originalInvoiceFingerprint || warranty.invoice}
              </span>
            </summary>
            <p dir="ltr" className="mt-1 break-all font-mono text-[11px]">
              {transferRecord.originalInvoiceFingerprint || warranty.invoice}
            </p>
          </details>

          <p className="rounded-xl bg-[#f1faf5] px-3 py-2 text-[11.5px] font-bold leading-relaxed text-[#155a34]">
            {lang === 'ar' ? 'تاريخ الشراء: ' : 'Purchase date: '}{formatDate(warranty.purchase)}
            <span className="block">{formatWarrantyUsage(warranty, lang === 'ar' ? 'ar' : 'en')}</span>
          </p>
          <p className="text-[11px] leading-relaxed text-[#5d786a]">{t.transfer.scanHint}</p>

          <div className="grid grid-cols-4 gap-2 text-center text-[10.5px] font-bold text-[#0f4c2c]" aria-label={lang === 'ar' ? 'قنوات التسليم' : 'Delivery channels'}>
            {[
              { label: lang === 'ar' ? 'واتساب' : 'WhatsApp', gold: false },
              { label: lang === 'ar' ? 'SMS قريباً' : 'SMS soon', gold: true },
              { label: lang === 'ar' ? 'باركود QR' : 'QR code', gold: false },
              { label: lang === 'ar' ? 'كود يدوي' : 'Manual code', gold: true },
            ].map((c) => (
              <span key={c.label} className="glass-card flex flex-col items-center gap-1 px-1 py-2">
                <span className={`icon-3d grid h-9 w-9 place-items-center rounded-lg text-white ${c.gold ? 'bg-gradient-to-br from-[#f0cb6c] to-[#d4a63a] text-[#0f4c2c]' : 'bg-gradient-to-br from-[#2d8f56] to-[#0f4c2c]'}`}>
                  <MessageCircle className="h-4 w-4" />
                </span>
                {c.label}
              </span>
            ))}
          </div>

          <button
            type="button"
            disabled={waOpening}
            onClick={() => {
              if (waOpening) return;
              setWaOpening(true);
              window.open(
                buildWhatsAppTransferUrl(warranty.product, buildTransferAcceptUrl(transferRecord.code), lang, `${lang === 'ar' ? 'تاريخ الشراء' : 'Purchase date'}: ${formatDate(warranty.purchase)}\n${formatWarrantyUsage(warranty, lang === 'ar' ? 'ar' : 'en')}`),
                '_blank',
                'noopener,noreferrer',
              );
              setTimeout(() => setWaOpening(false), 3000);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{lang === 'ar' ? 'تحويل عبر واتساب + QR' : 'Transfer via WhatsApp + QR'}</span>
          </button>

          {siblings.length > 1 && (
            <p className="rounded-xl bg-[#e8f5ee] px-3 py-2 text-[11px] font-bold leading-relaxed text-[#0f4c2c]">
              {lang === 'ar'
                ? `هذا الكود لمنتج «${warranty.product}» فقط. باقي منتجات الفاتورة تبقى عندك، ولا ينتقل هذا المنتج إلا بعد قبول المشتري.`
                : `This code is for “${warranty.product}” only. Other invoice products stay with you; it moves only after the buyer accepts.`}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {onCancelTransfer && (
              <button
                type="button"
                onClick={() => onCancelTransfer(warranty)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#f5c2c7] bg-white px-4 py-2 text-xs font-bold text-[#c84b4b] transition hover:bg-[#fceeee]"
              >
                <span>{lang === 'ar' ? 'إلغاء كود النقل' : 'Cancel transfer code'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRegenerate(warranty)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-4 py-2 text-xs font-bold text-[#0f4c2c] transition hover:bg-[#f4f7f5]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.transfer.generateNew}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#1b6b3e] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#155a34]"
            >
              {t.nav.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface RedeemTransferModalProps {
  isOpen: boolean;
  initialCode?: string;
  onClaim: (code: string, newOwnerName?: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export const RedeemTransferModal: React.FC<RedeemTransferModalProps> = ({
  isOpen,
  initialCode = '',
  onClaim,
  onClose,
}) => {
  const { t } = useLanguage();
  const [code, setCode] = useState(initialCode);
  const [newOwner, setNewOwner] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCode(initialCode);
      setError('');
    }
  }, [isOpen, initialCode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) {
      setError(t.transfer.redeemErrorEmpty);
      return;
    }
    setSubmitting(true);
    const res = await onClaim(cleaned, newOwner.trim() || undefined);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || t.transfer.redeemErrorNotFound);
      return;
    }
    setCode('');
    setNewOwner('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.transfer.redeemTitle}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-[22px] border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ArrowLeftRight className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-extrabold">{t.transfer.redeemTitle}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[#3f5c4d]">{t.transfer.redeemSubtitle}</p>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#3f5c4d]">
              {t.transfer.codeLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setError('');
              }}
              placeholder={t.transfer.redeemPlaceholder}
              className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 font-mono text-sm font-bold text-[#0f4c2c] focus:border-[#1b6b3e] focus:bg-white"
            />
          </div>

          <div>
            <input
              type="text"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder={t.transfer.newOwnerPlaceholder}
              className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-sm text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#f5c2c7] bg-[#fceeee] px-3 py-2 text-xs font-bold text-[#c84b4b]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#dcebe2] bg-white px-4 py-2 text-sm font-bold text-[#3f5c4d] hover:bg-[#f4f7f5]"
            >
              {t.nav.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#1b6b3e] px-5 py-2 text-sm font-bold text-white hover:bg-[#155a34] disabled:opacity-60"
            >
              {submitting ? '…' : t.transfer.redeemSubmit}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
