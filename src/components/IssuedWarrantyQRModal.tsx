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
  MessageSquareText,
  QrCode,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { Warranty } from '../types/warranty';
import { useLanguage } from '../i18n';
import { buildIssuedAcceptUrl, buildSmsIssuedUrl, buildWhatsAppIssuedUrl } from '../utils/transferLink';
import { normalizeSaudiPhone } from '../utils/phoneAuth';
import { auth } from '../firebase';
import { maskPhone } from '../utils/warrantyLogic';
import { publishTransferCode } from '../services/cloudSync';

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
  // Temporary store link: published to transfers/{code} and confirmed
  // before QR/WhatsApp are enabled — never show a link that would fail
  // for the consumer (same publish-first rule as individual transfers).
  const [linkState, setLinkState] = useState<'idle' | 'publishing' | 'ready' | 'error'>('idle');
  const [linkError, setLinkError] = useState('');
  const [publishTick, setPublishTick] = useState(0);
  const acceptUrl = warranty?.claimCode ? buildIssuedAcceptUrl(warranty.claimCode) : '';

  useEffect(() => { setWaOpening(false); }, [isOpen, warranty?.id]);

  useEffect(() => {
    if (!isOpen || !warranty?.claimCode) { setLinkState('idle'); return; }
    let active = true;
    setLinkState('publishing');
    setLinkError('');
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setLinkState('error');
      setLinkError(isEn ? 'Sign in with the store account first, then retry publishing the link.' : 'سجّل دخولك بحساب المتجر أولاً، ثم أعد نشر الرابط.');
      return;
    }
    const expiresAt = warranty.claimExpiresAt && new Date(warranty.claimExpiresAt).getTime() > Date.now()
      ? warranty.claimExpiresAt
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    publishTransferCode(uid, {
      code: warranty.claimCode,
      warrantyId: warranty.id,
      warrantySnapshot: warranty,
      fromOwner: warranty.store,
      originalInvoiceFingerprint: warranty.invoiceFingerprint || '',
      createdAt: new Date().toISOString(),
      expiresAt,
    })
      .then(() => { if (active) setLinkState('ready'); })
      .catch((error: unknown) => {
        if (!active) return;
        const code = (error as { code?: string })?.code ?? '';
        setLinkState('error');
        setLinkError(
          code === 'transfer/claimed'
            ? (isEn ? 'This link was already used. Issue a new warranty link.' : 'هذا الرابط استُخدم مسبقاً. أصدر رابطاً جديداً.')
            : code.includes('permission-denied')
              ? (isEn ? 'The cloud refused to publish the link (permission denied).' : 'رفضت السحابة نشر الرابط (لا توجد صلاحية).')
              : (isEn ? 'Could not publish the temporary link. Check the connection and retry.' : 'تعذّر نشر الرابط المؤقت. تحقق من الاتصال وحاول مرة أخرى.')
        );
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, warranty?.id, publishTick]);

  useEffect(() => {
    if (!isOpen || linkState !== 'ready' || !acceptUrl) {
      setQrUrl('');
      setCopied(null);
      return;
    }
    let active = true;
    QRCode.toDataURL(acceptUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f4c2c', light: '#ffffff' },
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
  }, [isOpen, linkState, acceptUrl]);

  if (!isOpen || !warranty) return null;

  const isAccepted = warranty.consumerAcceptanceStatus === 'accepted';
  const isRejected = warranty.consumerAcceptanceStatus === 'rejected';
  const isPendingAcceptance =
    warranty.consumerAcceptanceStatus === 'pending_acceptance';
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
          ? 'Temporary link copied'
          : 'تم نسخ الرابط المؤقت'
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
        <div className="flex items-start justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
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
                  ? 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c]'
                  : isPendingAcceptance
                    ? 'border-[#f2d4ad] bg-[#fffaf2] text-[#8a4508]'
                    : isDelivered
                      ? 'border-[#b7dcc6] bg-[#e8f5ee] text-[#0f4c2c]'
                      : 'border-[#f2d4ad] bg-[#fffaf2] text-[#8a4508]'
            }`}
          >
            {isRejected ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#c84b4b]" />
            ) : isAccepted || (isDelivered && !isPendingAcceptance) ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1b6b3e]" />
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
                        ? 'Awaiting customer acceptance — send the accept link via WhatsApp or show the QR'
                        : 'بانتظار قبول العميل — أرسل له رابط القبول واتساب أو اعرض QR ليفتحه بحسابه'
                      : isDelivered
                        ? isEn
                          ? 'Delivered directly to the consumer account'
                          : 'تم التسليم إلى حساب المستهلك'
                        : isEn
                          ? 'Pending — waiting for consumer sign-in with this number'
                          : 'معلّق — بانتظار تسجيل دخول المستهلك بنفس الرقم'}
              </p>
              <p className="mt-0.5 font-mono text-[11.5px] opacity-85" dir="ltr">
                {maskPhone(warranty.consumerPhone)}
              </p>
            </div>
          </div>

          {/* Temporary Backup QR Code */}
          <div className="rounded-2xl border-2 border-dashed border-[#b7dcc6] bg-[#f7fbf8] p-4 text-center">
            <p className="mb-2 text-[12px] font-bold text-[#0f4c2c]">
              {isEn
                ? 'Temporary Accept Link + QR (Valid 24h, one use)'
                : 'رابط قبول مؤقت + QR (صالح 24 ساعة، مرة واحدة)'}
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
                <span className="rounded-lg bg-white px-3 py-1 font-mono text-[13px] font-extrabold tracking-wider text-[#0f4c2c] ring-1 ring-[#dcebe2]" dir="ltr">
                  {warranty.claimCode}
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue(warranty.claimCode!, 'code')}
                  aria-label={isEn ? 'Copy claim code' : 'نسخ كود الاستلام'}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#dcebe2] bg-white text-[#1b6b3e] hover:bg-[#e8f5ee]"
                >
                  {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            )}
            <p className="mt-2 text-[11px] text-[#5d786a]">
              {linkState === 'publishing'
                ? (isEn ? 'Publishing the temporary link…' : 'جارٍ نشر الرابط المؤقت…')
                : linkState === 'error'
                  ? linkError
                  : isEn
                    ? 'Temporary link valid 24 hours, used once: the consumer signs in to their individual account and accepts or rejects the invoice.'
                    : 'رابط مؤقت صالح 24 ساعة ويُستخدم مرة واحدة: المستهلك يسجّل دخوله بحسابه الفرد ويقبل الفاتورة أو يرفضها.'}
            </p>
            {linkState === 'error' && (
              <button
                type="button"
                onClick={() => setPublishTick((n) => n + 1)}
                className="mt-2 rounded-lg bg-[#0f4c2c] px-4 py-2 text-[12px] font-extrabold text-white"
              >
                {isEn ? 'Retry publishing the link' : 'إعادة نشر الرابط'}
              </button>
            )}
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
              <span className="font-bold text-[#0f4c2c]">
                {warranty.price ? formatSAR(warranty.price) : '—'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={waOpening || linkState !== 'ready'}
            onClick={() => {
              if (waOpening) return;
              setWaOpening(true);
              window.open(
                buildWhatsAppIssuedUrl(warranty.store, warranty.product, acceptUrl, lang, normalizeSaudiPhone(warranty.consumerPhone || '') || undefined),
                '_blank',
                'noopener,noreferrer',
              );
              setTimeout(() => setWaOpening(false), 3000);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إرسال واتساب لرقم العميل' : 'WhatsApp to customer number'}</span>
          </button>
          <button
            type="button"
            disabled={linkState !== 'ready' || !normalizeSaudiPhone(warranty.consumerPhone || '')}
            onClick={() => {
              const phone = normalizeSaudiPhone(warranty.consumerPhone || '');
              if (!phone) return;
              window.location.href = buildSmsIssuedUrl(warranty.store, warranty.product, acceptUrl, phone, lang);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1b6b3e] px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            <MessageSquareText className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إرسال رسالة نصية لرقم العميل' : 'SMS to customer number'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onSwitchToConsumer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToConsumer(warranty.consumerPhone);
                }}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1b6b3e] px-3 text-[12.5px] font-bold text-white hover:bg-[#155a34]"
              >
                <User className="h-4 w-4" />
                <span>{isEn ? 'Review as Consumer' : 'معاينة إشعار العميل'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={linkState !== 'ready'}
              onClick={() => void copyValue(acceptUrl, 'qr')}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12.5px] font-bold text-[#0f4c2c] hover:bg-[#e8f5ee] disabled:opacity-50"
            >
              {copied === 'qr' ? (
                <Check className="h-4 w-4 text-[#1b6b3e]" />
              ) : (
                <QrCode className="h-4 w-4 text-[#1b6b3e]" />
              )}
              <span>{isEn ? 'Copy QR' : 'نسخ الرمز'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-[#f7fbf8] px-4 text-[12.5px] font-extrabold text-[#0f4c2c] hover:bg-[#e8f5ee]"
            >
              <BackIcon className="h-4 w-4 text-[#1b6b3e]" />
              <span>{isEn ? 'Back to Merchant' : 'رجوع للتاجر'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
