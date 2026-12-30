import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { quickChipsFor } from '../utils/quickChips';

const MANUAL = '__manual__';
const fieldCls =
  'min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white';

/**
 * Suggestion field as a clean dropdown (same style as «المنتج المرتبط»
 * in the claim form): options only appear when the field is pressed.
 * The last option «أخرى (إدخال يدوي)» reveals a free-text input.
 * The chosen/typed value is written to the exact same state variable
 * the old text input + chips used, so saving is unchanged.
 */
export function SuggestionField({
  storeName,
  field,
  value,
  isEn,
  onChange,
  placeholder,
  readOnly,
  id,
}: {
  storeName?: string | null;
  field: 'product' | 'brand';
  value: string;
  isEn: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  id?: string;
}) {
  const options = quickChipsFor(storeName, field);
  const [manualChosen, setManualChosen] = useState(false);
  const manualRef = useRef<HTMLInputElement | null>(null);
  const isCustom = value.trim() !== '' && !options.includes(value);
  const manual = manualChosen || isCustom;

  if (readOnly) {
    return <input id={id} type="text" value={value} readOnly placeholder={placeholder} className={fieldCls} />;
  }

  return (
    <>
      <div className="relative">
        <select
          id={id}
          value={manual ? MANUAL : options.includes(value) ? value : ''}
          onChange={(e) => {
            const v = e.target.value;
            if (v === MANUAL) {
              setManualChosen(true);
              if (!isCustom) onChange('');
              window.setTimeout(() => manualRef.current?.focus(), 30);
            } else {
              setManualChosen(false);
              onChange(v);
            }
          }}
          className={`${fieldCls} appearance-none ps-3 pe-9`}
        >
          <option value="">{placeholder || (isEn ? 'Select…' : 'اختر…')}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
          <option value={MANUAL}>{isEn ? 'Other (type manually)' : 'أخرى (إدخال يدوي)'}</option>
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
      </div>
      {manual && (
        <input
          ref={manualRef}
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`${fieldCls} mt-2`}
        />
      )}
    </>
  );
}
