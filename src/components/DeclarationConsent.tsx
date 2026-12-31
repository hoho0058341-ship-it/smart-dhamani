import { ShieldCheck } from 'lucide-react';

/**
 * Mandatory legal declaration box: full text in a scrollable area, then an
 * unchecked-by-default consent checkbox. The parent keeps its execute
 * button disabled until `checked` is true. Consent state lives only in
 * the open dialog — never persisted across sessions.
 */
export function DeclarationConsent({
  texts,
  checked,
  onChange,
  isEn = false,
}: {
  texts: string[];
  checked: boolean;
  onChange: (checked: boolean) => void;
  isEn?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#d4a63a]/60 bg-[#fffdf5] p-3.5 text-start">
      <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-[#0f4c2c]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#b8860b]" />
        <span>{isEn ? 'Legal declaration & platform disclaimer' : 'الإقرار القانوني وإخلاء مسؤولية المنصة'}</span>
      </p>
      {texts.map((text, i) => (
        <div
          key={i}
          dir="rtl"
          tabIndex={0}
          aria-label={isEn ? 'Declaration text' : 'نص الإقرار'}
          className="mt-2 max-h-[180px] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-[#e8dcc0] bg-white px-3 py-2.5 text-[12px] leading-[1.9] text-[#0f2e20]"
        >
          {text}
        </div>
      ))}
      <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[#dcebe2] bg-white px-3 py-2.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[#1b6b3e]"
        />
        <span dir="rtl" className="text-[12.5px] font-bold leading-relaxed text-[#0f2e20]">
          قرأتُ الإقرار وإخلاء المسؤولية أعلاه وأوافق عليهما موافقةً كاملةً
        </span>
      </label>
    </div>
  );
}

/** Read-only declaration text viewer (details screen). */
export function DeclarationTextModal({
  title,
  text,
  onClose,
  isEn = false,
}: {
  title: string;
  text: string;
  onClose: () => void;
  isEn?: boolean;
}) {
  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-[#09291a]/60 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[24px] border border-[#dcebe2] bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 bg-[#0f4c2c] px-5 py-4 text-white">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <ShieldCheck className="h-5 w-5 text-[#f0cb6c]" />
            <span>{title}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-[16px] font-bold hover:bg-white/20"
          >
            ×
          </button>
        </div>
        <div className="overflow-y-auto whitespace-pre-wrap break-words px-5 py-4 text-[13px] leading-[2] text-[#0f2e20]">
          {text}
        </div>
        <div className="border-t border-[#dcebe2] bg-[#f7fbf8] p-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-[#1b6b3e] text-[14px] font-extrabold text-white hover:bg-[#155a34]"
          >
            {isEn ? 'Close' : 'إغلاق'}
          </button>
        </div>
      </div>
    </div>
  );
}
