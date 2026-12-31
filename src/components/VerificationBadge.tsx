import { BadgeCheck, FileText, PenLine, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Warranty } from '../types/warranty';
import { verificationLevel, VERIFICATION_LABELS, type VerificationLevel } from '../utils/verificationLevel';
import { useLanguage } from '../i18n';

const STYLES: Record<VerificationLevel, string> = {
  zatca: 'bg-[#e8f5ee] text-[#0f4c2c] border-[#b7dcc6]',
  merchant: 'bg-[#fdf6e0] text-[#7a5b06] border-[#e8c38e]',
  document: 'bg-[#eef4fb] text-[#2c4a6b] border-[#c3d5ea]',
  manual: 'bg-[#f1f3f2] text-[#5d6b63] border-[#d8dfdb]',
  warning: 'bg-[#fff4e6] text-[#a5560e] border-[#f0d3ae]',
};

const ICONS = {
  zatca: ShieldCheck,
  merchant: BadgeCheck,
  document: FileText,
  manual: PenLine,
  warning: ShieldAlert,
} as const;

/** One honest verification badge everywhere a warranty appears. */
export function VerificationBadge({ warranty, className = '' }: { warranty: Warranty; className?: string }) {
  const { lang } = useLanguage();
  const level = verificationLevel(warranty);
  const Icon = ICONS[level];
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold leading-snug ${STYLES[level]} ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span className="break-words">{VERIFICATION_LABELS[level][lang === 'ar' ? 'ar' : 'en']}</span>
    </span>
  );
}
