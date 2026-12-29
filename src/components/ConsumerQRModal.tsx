import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { BadgeCheck, Check, Copy, QrCode, ShieldCheck, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../i18n';
import { encodeConsumerQRPayload, normalizePhoneNumber } from '../services/warrantyTransferService';

interface ConsumerQRModalProps {
  isOpen: boolean;
  fullName?: string;
  phone?: string;
  accountId?: string;
  onClose: () => void;
  onNotify?: (msg: string) => void;
  onSavePhone?: (phone: string) => void;
}

export function ConsumerQRModal({
  isOpen,
  fullName,
  phone,
  accountId,
  onClose,
  onNotify,
  onSavePhone,
}: ConsumerQRModalProps) {
  const { lang, dir } = useLanguage();
  const isEn = lang === 'en';
  const [qrUrl, setQrUrl] = useState('');
  const [copiedField, setCopiedField] = useState<'phone' | 'payload' | null>(null);

  const [phoneDraft, setPhoneDraft] = useState('');
  useEffect(() => {
    if (isOpen) setPhoneDraft(phone && phone !== '0501234567' ? phone : '');
  }, [isOpen, phone]);
  const normalizedPhone = normalizePhoneNumber(
    phoneDraft || (phone && phone !== '0501234567' ? phone : '')
  );
  const hasPhone = /^05\d{8}$/.test(normalizedPhone);
  const effectiveAccountId = accountId || '';

  const qrPayload = useMemo(
    () =>
      hasPhone
        ? encodeConsumerQRPayload({
            phone: normalizedPhone,
            accountId: effectiveAccountId || undefined,
            name: fullName,
          })
        : '',
    [hasPhone, normalizedPhone, effectiveAccountId, fullName]
  );

  useEffect(() => {
    if (!isOpen) {
      setQrUrl('');
      setCopiedField(null);
      return;
    }
    if (!qrPayload) {
      setQrUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 260,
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
  }, [isOpen, qrPayload]);

  if (!isOpen) return null;

  const copyText = async (value: string, field: 'phone' | 'payload') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    onNotify?.(
      field === 'phone'
        ? isEn
          ? 'Mobile number copied'
          : 'تم نسخ رقم الجوال'
        : isEn
          ? 'Digital ID code copied'
          : 'تم نسخ رمز الهوية الرقمية'
    );
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'My Warranty QR' : 'رمزي الشخصي للضمانات'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2e20]/60 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-[400px] overflow-hidden rounded-[26px] border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="relative bg-[#0f5132] px-5 pt-5 pb-6 text-white">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15">
                <QrCode className="h-5 w-5 text-[#8fe4b8]" />
              </span>
              <div>
                <h3 className="text-[16px] font-extrabold">
                  {isEn ? 'My Warranty QR' : 'رمزي الشخصي'}
                </h3>
                <p className="text-[11.5px] text-[#bfe3d0]">
                  {isEn
                    ? 'Show this code at checkout to capture your number'
                    : 'اعرض هذا الرمز عند الكاشير لالتقاط رقمك تلقائياً'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'إغلاق'}
              className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5 text-center">
          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border-2 border-[#b7dcc6] bg-[#f7fbf8] p-4 shadow-xs">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={isEn ? 'Personal Warranty QR Code' : 'رمز QR الشخصي للضمانات'}
                className="h-[min(210px,62vw)] w-[min(210px,62vw)] rounded-xl bg-white p-1"
              />
            ) : (
              <div className="grid h-[min(210px,62vw)] w-[min(210px,62vw)] place-items-center rounded-xl bg-white text-[#5d786a]">
                <QrCode className="h-10 w-10 opacity-40" />
              </div>
            )}
            <div className="mt-3 flex items-center gap-1.5 text-[12px] font-bold text-[#0f5132]">
              <BadgeCheck className="h-4 w-4 text-[#198754]" />
              <span>{fullName || (isEn ? 'My account' : 'حسابي')}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-start">
            <div className="rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-2.5">
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-[#5d786a]">
                <Smartphone className="h-3 w-3 text-[#198754]" />
                <span>{isEn ? 'Mobile Number' : 'رقم الجوال'}</span>
              </span>
              <p className="mt-0.5 font-mono text-[13px] font-extrabold text-[#0f5132]" dir="ltr">
                {hasPhone ? normalizedPhone : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-2.5">
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-[#5d786a]">
                <ShieldCheck className="h-3 w-3 text-[#198754]" />
                <span>{isEn ? 'Account ID' : 'معرّف الحساب'}</span>
              </span>
              <p className="mt-0.5 truncate font-mono text-[12px] font-extrabold text-[#0f5132]" dir="ltr" title={effectiveAccountId}>
                {effectiveAccountId ? `${effectiveAccountId.slice(0, 8)}…` : '—'}
              </p>
            </div>
          </div>

          <p className="text-[11.5px] leading-relaxed text-[#5d786a]">
            {isEn
              ? 'When the merchant scans this QR your number is captured automatically; the merchant then sends a temporary accept link (WhatsApp or QR) to review and accept in your account.'
              : 'عند مسح المتجر لهذا الرمز يُلتقط رقم جوالك تلقائياً دون إملائه، ثم يرسل لك المتجر رابط قبول مؤقتاً (واتساب أو QR) تفتحه بحسابك الفرد للمراجعة والقبول.'}
          </p>

          <div className="flex items-center gap-2">
            <input
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
              placeholder="05XXXXXXXX"
              aria-label={isEn ? 'Mobile number' : 'رقم الجوال'}
              className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] font-bold text-[#0f5132] focus:border-[#198754] focus:bg-white"
            />
            <button
              type="button"
              disabled={!hasPhone}
              onClick={() => {
                onSavePhone?.(normalizedPhone);
                onNotify?.(isEn ? 'Mobile number saved' : 'تم حفظ رقم الجوال وتحديث الرمز');
              }}
              className="min-h-[42px] shrink-0 rounded-xl bg-[#198754] px-4 text-[12.5px] font-bold text-white hover:bg-[#146c43] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isEn ? 'Save' : 'حفظ'}
            </button>
          </div>
          {!hasPhone && (
            <p className="text-[11.5px] font-semibold text-[#a5560e]">
              {isEn
                ? 'Enter your real mobile number to generate your personal QR.'
                : 'أدخل رقم جوالك الحقيقي لتوليد رمزك الشخصي.'}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!hasPhone}
              onClick={() => void copyText(normalizedPhone, 'phone')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[12.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              {copiedField === 'phone' ? (
                <Check className="h-4 w-4 text-[#198754]" />
              ) : (
                <Copy className="h-4 w-4 text-[#198754]" />
              )}
              <span>{isEn ? 'Copy Phone' : 'نسخ الرقم'}</span>
            </button>
            <button
              type="button"
              disabled={!qrPayload}
              onClick={() => void copyText(qrPayload, 'payload')}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f5132] px-3 text-[12.5px] font-bold text-white hover:bg-[#0b3d26]"
            >
              {copiedField === 'payload' ? (
                <Check className="h-4 w-4 text-[#8fe4b8]" />
              ) : (
                <QrCode className="h-4 w-4 text-[#8fe4b8]" />
              )}
              <span>{isEn ? 'Copy ID Code' : 'نسخ رمز QR'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
