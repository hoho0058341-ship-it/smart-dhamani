import type { ReplyTemplate } from '../utils/claimReplyTemplates';

/**
 * Ready-made reply chips shown above a claim text field (v104).
 * Tapping a chip appends its text to the field without clearing what the
 * user typed; the field stays fully editable. Chips wrap so nothing
 * clips on a narrow folded phone.
 */
export function ReplyTemplateChips({
  templates,
  isEn,
  onPick,
}: {
  templates: ReplyTemplate[];
  isEn: boolean;
  onPick: (text: string) => void;
}) {
  return (
    <div className="mb-2">
      <span className="mb-1.5 block text-[11.5px] font-bold text-[#8a6d1f]">
        {isEn ? 'Ready-made replies — tap to insert, then edit:' : 'ردود جاهزة — اضغط للإدراج ثم عدّل:'}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {templates.map((tpl) => (
          <button
            key={tpl.labelAr}
            type="button"
            onClick={() => onPick(isEn ? tpl.textEn : tpl.textAr)}
            className="min-h-[36px] max-w-full rounded-full border border-[#d4a63a]/70 bg-[#fffaf0] px-3 py-1.5 text-[12px] font-bold leading-tight text-[#0f4c2c] transition-colors hover:bg-[#e8f5ee] active:bg-[#1b6b3e] active:text-white"
          >
            {isEn ? tpl.labelEn : tpl.labelAr}
          </button>
        ))}
      </div>
    </div>
  );
}
