import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  QrCode,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { Warranty } from '../types/warranty';
import { useLanguage } from '../i18n';
import { buildIssuedAcceptUrl, buildWhatsAppTransferUrl } from '../utils/transferLink';

interface IssuedWarrantyQRModalProps {
  isOpen: boolean;
  warranty: Warranty | null;
  backupQRString: string;
  onSwitchToConsumer?: (phone?: string) => void;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export function IssuedWarrantyQRModal({
  isOpen,
  warranty,
  backupQRString,
  onSwitchToConsumer,
  onClose,
  onNotify,
}: IssuedWarrantyQRModalProps) {
  const { lang, dir, isRTL, formatDate, formatSAR, t } = useLanguage();
  const isEn = lang === 'en';
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState<'code' | 'qr' | null>(null);
  const [waOpening, setWaOpening] = useState(false);

  useEffect(() => { setWaOpening(false); }, [isOpen, warranty?.id]);

  useEffect(() => {
    if (!isOpen || !backupQRString) {
      setQrUrl('');
      setCopied(null);
      return;
    }
    let active = true;
    QRCode.toDataURL(buildIssuedAcceptUrl(backupQRString), {
      width: 240,
      margin: 2,
      color: { dark: '#0f5132', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, backupQRString]);

  if (!isOpen || !warranty) return null;

  const isAccepted = warranty.consumerAcceptanceStatus === 'accepted';
  const isRejected = warranty.consumerAcceptanceStatus === 'rejected';
  const isPendingAcceptance =
    warranty.consumerAcceptanceStatus === 'pending_acceptance' &&
    warranty.deliveryStatus !== 'pending_claim';
  const isDelivered =
    isAccepted ||
    warranty.deliveryStatus === 'delivered' ||
    warranty.deliveryStatus === 'claimed_via_qr';

  const copyValue = async (val: string, field: 'code' | 'qr') => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = val;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(field);
    onNotify?.(
      field === 'code'
        ? isEn
          ? 'Backup claim code copied'
          : 'تم نسخ كود الاستلام الاحتياطي'
        : isEn
          ? 'Backup QR link copied'
          : 'تم نسخ رمز QR الاحتياطي'
    );
    window.setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Warranty Sent Confirmation' : 'تأكيد إرسال الضمان'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/60 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-[440px] overflow-hidden rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 bg-[#0f5132] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt={t.brandName}
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <h3 className="text-[16px] font-extrabold">
                {isEn ? 'Warranty Issued & Sent' : 'تم إصدار الضمان وإرساله'}
              </h3>
              <p className="text-[11.5px] text-[#bfe3d0]">
                {t.brandName} • {warranty.product}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[calc(100dvh-7rem)] space-y-4 overflow-y-auto p-5">
          {/* Delivery & acceptance status banner */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] font-bold ${
              isRejected
                ? 'border-[#f5c2c7] bg-[#fff5f5] text-[#b42318]'
                : isAccepted
                  ? 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f5132]'
                  : isPendingAcceptance
                    ? 'border-[#f2d4ad] bg-[#fffaf2] text-[#8a4508]'
                    : isDelivered
                      ? 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f5132]'
                      : 'border-[#f2d4ad] bg-[#fffaf2] text-[#8a4508]'
            }`}
          >
            {isRejected ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#c84b4b]" />
            ) : isAccepted || (isDelivered && !isPendingAcceptance) ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#198754]" />
            ) : (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#e88b32]" />
            )}
            <div>
              <p>
                {isRejected
                  ? isEn
                    ? 'Rejected by customer'
                    : 'تم رفض الضمان من قِبل العميل'
                  : isAccepted
                    ? isEn
                      ? 'Accepted & verified by the consumer'
                      : 'مقبول وموثّق من قِبل المستهلك'
                    : isPendingAcceptance
                      ? isEn
                        ? 'Sent — consumer notified & awaiting acceptance'
                        : 'تم الإرسال — وصل إشعار للمستهلك وبانتظار القبول'
                      : isDelivered
                        ? isEn
                          ? 'Delivered directly to the consumer account'
                          : 'تم التسليم فوراً إلى حساب المستهلك'
                        : isEn
                          ? 'Pending — waiting for consumer sign-in with this number'
                          : 'معلّق — بانتظار تسجيل دخول المستهلك بنفس الرقم'}
              </p>
              <p className="mt-0.5 font-mono text-[11.5px] opacity-85" dir="ltr">
                {warranty.consumerPhone}
              </p>
            </div>
          </div>

          {/* Temporary Backup QR Code */}
          <div className="rounded-2xl border-2 border-dashed border-[#b7dcc6] bg-[#f7fbf8] p-4 text-center">
            <p className="mb-2 text-[12px] font-bold text-[#0f5132]">
              {isEn
                ? 'Backup Cashier QR Code (Valid 24h)'
                : 'باركود QR احتياطي للاستلام الفوري (صالح 24 ساعة)'}
            </p>
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={isEn ? 'Backup Warranty Claim QR' : 'باركود استلام الضمان الاحتياطي'}
                className="mx-auto h-[min(185px,58vw)] w-[min(185px,58vw)] rounded-xl bg-white p-1.5 shadow-xs"
              />
            ) : (
              <div className="mx-auto grid h-[min(185px,58vw)] w-[min(185px,58vw)] place-items-center rounded-xl bg-white">
                <QrCode className="h-9 w-9 text-[#97bfa9]" />
              </div>
            )}
            {warranty.claimCode && (
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="rounded-lg bg-white px-3 py-1 font-mono text-[13px] font-extrabold tracking-wider text-[#0f5132] ring-1 ring-[#dcebe2]" dir="ltr">
                  {warranty.claimCode}
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue(warranty.claimCode!, 'code')}
                  aria-label={isEn ? 'Copy claim code' : 'نسخ كود الاستلام'}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#dcebe2] bg-white text-[#198754] hover:bg-[#e8f5ee]"
                >
                  {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            )}
            <p className="mt-2 text-[11px] text-[#5d786a]">
              {isEn
                ? 'Ask the customer to scan this QR with the Damani Smart camera to claim instantly.'
                : 'اطلب من العميل مسح هذا الرمز بكاميرا «ضماني الذكي» لاستلام الضمان مباشرة عند الزحام.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e8f2ec] bg-[#fbfefd] p-2.5 text-center text-[11.5px]">
            <div>
              <span className="block text-[#5d786a]">{isEn ? 'Invoice' : 'الفاتورة'}</span>
              <span className="font-mono font-bold text-[#0f2e20]" dir="ltr">
                {warranty.invoice}
              </span>
            </div>
            <div>
              <span className="block text-[#5d786a]">{isEn ? 'Date' : 'التاريخ'}</span>
              <span className="font-bold text-[#0f2e20]">{formatDate(warranty.purchase)}</span>
            </div>
            <div>
              <span className="block text-[#5d786a]">{isEn ? 'Price' : 'السعر'}</span>
              <span className="font-bold text-[#0f5132]">
                {warranty.price ? formatSAR(warranty.price) : '—'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={waOpening || !backupQRString}
            onClick={() => {
              if (waOpening) return;
              setWaOpening(true);
              window.open(
                buildWhatsAppTransferUrl(warranty.product, buildIssuedAcceptUrl(backupQRString), lang),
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

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onSwitchToConsumer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToConsumer(warranty.consumerPhone);
                }}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#198754] px-3 text-[12.5px] font-bold text-white hover:bg-[#146c43]"
              >
                <User className="h-4 w-4" />
                <span>{isEn ? 'Review as Consumer' : 'معاينة إشعار العميل'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyValue(backupQRString, 'qr')}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              {copied === 'qr' ? (
                <Check className="h-4 w-4 text-[#198754]" />
              ) : (
                <QrCode className="h-4 w-4 text-[#198754]" />
              )}
              <span>{isEn ? 'Copy QR' : 'نسخ الرمز'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-[#f7fbf8] px-4 text-[12.5px] font-extrabold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              <BackIcon className="h-4 w-4 text-[#198754]" />
              <span>{isEn ? 'Back to Merchant' : 'رجوع للتاجر'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
