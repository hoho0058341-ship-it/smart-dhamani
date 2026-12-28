import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../i18n';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  /** Strict confirmation: user must type this word to enable confirm. */
  requireTypedWord?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  requireTypedWord,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { t, lang } = useLanguage();
  const isEn = lang === 'en';
  const resolvedConfirm = confirmLabel ?? (isEn ? 'Confirm' : 'تأكيد الحذف');
  const resolvedCancel = cancelLabel ?? (isEn ? 'Cancel' : 'إلغاء');

  const [typed, setTyped] = useState('');
  useEffect(() => { if (open) setTyped(''); }, [open]);
  const typedOk = !requireTypedWord || typed.trim() === requireTypedWord;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-[#09291a]/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
        className="animate-modal-in w-full max-w-[420px] overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-start gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                tone === 'danger'
                  ? 'bg-[#fceeee] text-[#c84b4b]'
                  : 'bg-[#e8f5ee] text-[#198754]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 id="confirm-modal-title" className="text-[16px] font-bold text-[#0f2e20]">
                {title}
              </h2>
              <p
                id="confirm-modal-desc"
                className="mt-1.5 text-[13px] leading-relaxed text-[#3f5c4d]"
              >
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.nav.close}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4faf6] hover:text-[#0f2e20]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {requireTypedWord && (
          <div className="px-5 pb-1">
            <label className="block text-[12.5px] font-bold text-[#7a1f1f]">
              {isEn ? `To confirm this permanent deletion, type ${requireTypedWord}:` : `لتأكيد هذا الحذف النهائي اكتب: ${requireTypedWord}`}
              <input
                type="text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#e5b4b4] bg-[#fff7f7] px-3 text-[14px] font-bold text-[#7a1f1f] outline-none focus:border-[#c84b4b]"
              />
            </label>
          </div>
        )}
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#3f5c4d] hover:bg-[#f4faf6]"
          >
            {resolvedCancel}
          </button>
          <button
            type="button"
            disabled={!typedOk}
            onClick={onConfirm}
            className={`min-h-[44px] rounded-xl px-5 text-[13px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              tone === 'danger'
                ? 'bg-[#c84b4b] hover:bg-[#a93b3b]'
                : 'bg-[#198754] hover:bg-[#146c43]'
            }`}
          >
            {resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
