import { quickChipsFor } from '../utils/quickChips';

/**
 * Horizontally scrollable quick-choice chips under the product/brand
 * fields. The list follows the store sector detected from the QR store
 * name; the last chip clears the field and focuses it for manual entry.
 */
export function QuickChips({
  storeName,
  field,
  value,
  isEn,
  inputRef,
  onPick,
}: {
  storeName?: string | null;
  field: 'product' | 'brand';
  value: string;
  isEn: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onPick: (value: string) => void;
}) {
  const chips = quickChipsFor(storeName, field);
  return (
    <div
      className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label={isEn ? 'Quick suggestions' : 'اقتراحات سريعة'}
    >
      {chips.map((chip) => {
        const active = value.trim() === chip;
        return (
          <button
            key={chip}
            type="button"
            onClick={() => onPick(chip)}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[12px] font-bold transition-colors ${
              active
                ? 'border-[#198754] bg-[#198754] text-white'
                : 'border-[#cfe6d8] bg-[#e8f5ee] text-[#0f5132] hover:bg-[#d8efe1]'
            }`}
          >
            {chip}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => {
          onPick('');
          // Focus after the clear renders so the keyboard opens on the field.
          window.setTimeout(() => inputRef?.current?.focus(), 30);
        }}
        className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full border border-dashed border-[#198754]/60 bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
      >
        {isEn ? '+ Other (type manually)' : '+ أخرى (إدخال يدوي)'}
      </button>
    </div>
  );
}
