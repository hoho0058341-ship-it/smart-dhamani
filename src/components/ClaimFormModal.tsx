import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { ClaimTypeKey, Warranty } from '../types/warranty';
import { CLAIM_TYPE_LABELS } from '../utils/warrantyLogic';
import { MinistryActionButtons } from './MinistryActionButtons';
import { useLanguage } from '../i18n';

interface ClaimFormModalProps {
  open: boolean;
  warranties: Warranty[];
  initialWarrantyId?: string;
  defaultPhone: string;
  onClose: () => void;
  onSubmit: (payload: {
    warrantyId: string;
    type: ClaimTypeKey;
    contactPhone: string;
    issueDescription: string;
  }) => void;
}

export function ClaimFormModal({
  open,
  warranties,
  initialWarrantyId,
  defaultPhone,
  onClose,
  onSubmit,
}: ClaimFormModalProps) {
  const { t, lang, formatClaimType } = useLanguage();
  const isEn = lang === 'en';
  const [warrantyId, setWarrantyId] = useState(initialWarrantyId ?? '');
  const [type, setType] = useState<ClaimTypeKey>('repair');
  const [contactPhone, setContactPhone] = useState(defaultPhone);
  const [issueDescription, setIssueDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setWarrantyId(initialWarrantyId || warranties[0]?.id || '');
      setType('repair');
      setContactPhone(defaultPhone);
      setIssueDescription('');
      setError(null);
    }
  }, [open, initialWarrantyId, warranties, defaultPhone]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!warrantyId) {
      setError(isEn ? 'Please select the product for this claim.' : 'يرجى اختيار المنتج المرتبط بالمطالبة.');
      return;
    }
    if (issueDescription.trim().length < 5) {
      setError(
        isEn
          ? 'Please enter a clear description of the fault or claim reason.'
          : 'يرجى كتابة وصف واضح للعطل أو سبب المطالبة.'
      );
      return;
    }
    onSubmit({
      warrantyId,
      type,
      contactPhone: contactPhone.trim() || defaultPhone,
      issueDescription: issueDescription.trim(),
    });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="claim-modal-title"
        className="animate-modal-in flex max-h-[90vh] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#dcebe2] px-5 py-4">
          <h2 id="claim-modal-title" className="text-[16px] font-bold text-[#0f5132]">
            {isEn ? 'Create New Warranty Claim' : 'إنشاء مطالبة ضمان جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="grid h-9 w-9 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4faf6] hover:text-[#0f5132]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {warranties.length === 0 ? (
            <p className="rounded-xl bg-[#fff4e6] p-3 text-[13px] text-[#8a4508]">
              {isEn
                ? 'No warranties registered yet. Add a warranty first to submit a claim.'
                : 'لا توجد ضمانات مسجلة حالياً. أضف ضماناً أولاً لتتمكن من تقديم مطالبة.'}
            </p>
          ) : (
            <>
              <div>
                <label htmlFor="claimWarranty" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                  {isEn ? 'Linked Product *' : 'المنتج المرتبط *'}
                </label>
                <div className="relative">
                  <select
                    id="claimWarranty"
                    value={warrantyId}
                    onChange={(e) => setWarrantyId(e.target.value)}
                    className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-[#f7fbf8] ps-3 pe-9 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
                  >
                    {warranties.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.product} — {w.store}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                  {isEn ? 'Claim Type' : 'نوع المطالبة'}
                </span>
                <div className="grid grid-cols-3 gap-1.5 min-[431px]:gap-2">
                  {(Object.keys(CLAIM_TYPE_LABELS) as ClaimTypeKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setType(key)}
                      className={`min-h-[44px] rounded-xl border px-1 text-[11px] leading-tight min-[431px]:px-2 min-[431px]:text-[12px] font-semibold transition-colors ${
                        type === key
                          ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]'
                          : 'border-[#dcebe2] bg-white text-[#3f5c4d] hover:bg-[#f4faf6]'
                      }`}
                    >
                      {formatClaimType(key)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="claimPhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                  {isEn ? 'Contact Number' : 'رقم التواصل'}
                </label>
                <input
                  id="claimPhone"
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="claimIssue" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                  {isEn ? 'Fault / Issue Description *' : 'وصف العطل أو المشكلة *'}
                </label>
                <textarea
                  id="claimIssue"
                  rows={4}
                  value={issueDescription}
                  onChange={(e) => {
                    setIssueDescription(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={
                    isEn
                      ? 'Briefly explain the issue and when it started...'
                      : 'اشرح المشكلة بإيجاز ومتى بدأت لتسهيل إجراءات الصيانة أو الاستبدال...'
                  }
                  className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-[14px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#198754] focus:bg-white"
                />
              </div>

              {error && <p className="text-[12px] font-medium text-[#c84b4b]">{error}</p>}
            </>
          )}

          <div className="border-t border-[#e8f2ec] pt-3">
            <span className="mb-2 block text-[11.5px] font-semibold text-[#5d786a]">
              {isEn
                ? 'Direct contact with Ministry of Commerce if claim is rejected'
                : 'تواصل مباشر مع وزارة التجارة عند رفض المطالبة'}
            </span>
            <MinistryActionButtons compact />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#3f5c4d] hover:bg-[#f4faf6]"
          >
            {isEn ? 'Cancel' : 'إلغاء'}
          </button>
          <button
            type="submit"
            disabled={warranties.length === 0}
            className="min-h-[44px] rounded-xl bg-[#198754] px-5 text-[13px] font-bold text-white hover:bg-[#146c43] disabled:opacity-50"
          >
            {isEn ? 'Save Claim' : 'حفظ المطالبة'}
          </button>
        </div>
      </form>
    </div>
  );
}
