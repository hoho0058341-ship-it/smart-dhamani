import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, MessageCircle, Paperclip, Send, Wrench, X } from 'lucide-react';
import type { ClaimTypeKey, Warranty } from '../types/warranty';
import { CLAIM_TYPE_LABELS, getWarrantyStatus } from '../utils/warrantyLogic';
import { MinistryActionButtons } from './MinistryActionButtons';
import { ReplyTemplateChips } from './ReplyTemplateChips';
import { appendTemplateText, CLAIM_ISSUE_TEMPLATES } from '../utils/claimReplyTemplates';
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
    attachmentName?: string;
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
  const [attachmentName, setAttachmentName] = useState('');

  useEffect(() => {
    if (open) {
      setWarrantyId(initialWarrantyId || warranties[0]?.id || '');
      setType('repair');
      setContactPhone(defaultPhone);
      setIssueDescription('');
      setError(null);
      setAttachmentName('');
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
  const selected = warranties.find((w) => w.id === warrantyId);
  const storeDigits = (selected?.storePhone ?? '').replace(/\D/g, '').replace(/^0/, '966');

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
      attachmentName: attachmentName || undefined,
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
          <h2 id="claim-modal-title" className="flex items-center gap-2.5 text-[16px] font-bold text-[#0f4c2c]">
            <span className="icon-3d grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#2d8f56] to-[#0f4c2c] text-[#f0cb6c]"><Wrench className="h-5 w-5" /></span>
            {isEn ? 'Open a Maintenance Claim' : 'فتح مطالبة صيانة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.nav.close}
            className="grid h-9 w-9 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4f7f5] hover:text-[#0f4c2c]"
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
                <label htmlFor="claimWarranty" className="mb-1.5 block text-[13px] font-semibold text-[#0f4c2c]">
                  {isEn ? 'Linked Product *' : 'المنتج المرتبط *'}
                </label>
                <div className="relative">
                  <select
                    id="claimWarranty"
                    value={warrantyId}
                    onChange={(e) => setWarrantyId(e.target.value)}
                    className="min-h-[44px] w-full appearance-none rounded-xl border border-[#dcebe2] bg-[#f7fbf8] ps-3 pe-9 text-[14px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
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


              {selected && (() => {
                const st = getWarrantyStatus(selected);
                const expired = st.key === 'expired';
                const rows: Array<[string, string]> = [
                  [isEn ? 'Store' : 'اسم المتجر', selected.store || '—'],
                  [isEn ? 'Invoice number' : 'رقم الفاتورة', selected.invoice || '—'],
                  [isEn ? 'Serial / IMEI' : 'الرقم التسلسلي / IMEI', selected.serialNumber || '—'],
                  [isEn ? 'Purchase date' : 'تاريخ الشراء', selected.purchase || '—'],
                  [isEn ? 'Expiry date' : 'تاريخ الانتهاء', st.endDateIso || '—'],
                  [isEn ? 'Warranty status' : 'حالة الضمان', expired ? (isEn ? 'Expired' : 'منتهي') : (isEn ? 'Active' : 'ساري')],
                ];
                return (
                  <div className="rounded-2xl border border-[#cfe6d8] bg-[#eef8f2] p-3.5" aria-readonly="true">
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {rows.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="text-[11px] font-semibold text-[#5d786a]">{label}</dt>
                          <dd className={`truncate text-[13px] font-bold ${label.includes('حالة') || label.includes('status') ? (expired ? 'text-[#c84b4b]' : 'text-[#0a7a55]') : 'text-[#0f2e20]'}`}>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })()}

              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-[#0f4c2c]">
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
                          ? 'border-[#1b6b3e] bg-[#e8f5ee] text-[#0f4c2c]'
                          : 'border-[#dcebe2] bg-white text-[#3f5c4d] hover:bg-[#f4f7f5]'
                      }`}
                    >
                      {formatClaimType(key)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="claimPhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f4c2c]">
                  {isEn ? 'Contact Number' : 'رقم التواصل'}
                </label>
                <input
                  id="claimPhone"
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#1b6b3e] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="claimIssue" className="mb-1.5 block text-[13px] font-semibold text-[#0f4c2c]">
                  {isEn ? 'Fault / Issue Description *' : 'وصف العطل أو المشكلة *'}
                </label>
                <ReplyTemplateChips
                  templates={CLAIM_ISSUE_TEMPLATES}
                  isEn={isEn}
                  onPick={(text) => {
                    setIssueDescription((prev) => appendTemplateText(prev, text));
                    if (error) setError(null);
                  }}
                />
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
                  className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-[14px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#1b6b3e] focus:bg-white"
                />
              </div>


              <div>
                <label htmlFor="claimAttachment" className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#1b6b3e]/50 bg-[#f7fbf8] px-4 text-[13px] font-bold text-[#0f4c2c]">
                  <Paperclip className="h-4 w-4" />
                  {attachmentName || (isEn ? '+ Attach a photo or video of the fault (optional)' : '+ إرفاق صورة أو فيديو للعطل (اختياري)')}
                </label>
                <input id="claimAttachment" type="file" accept="image/*,video/*" className="hidden"
                  onChange={(e) => setAttachmentName(e.target.files?.[0]?.name ?? '')} />
              </div>

              {error && <p className="text-[12px] font-medium text-[#c84b4b]">{error}</p>}
            </>
          )}

          {!selected?.merchantId && storeDigits.length >= 11 && (
            <a
              href={`https://wa.me/${storeDigits}?text=${encodeURIComponent(isEn ? `Maintenance claim for ${selected?.product ?? ''} from ${selected?.store ?? ''}: ${issueDescription}` : `مطالبة صيانة لمنتج ${selected?.product ?? ''} من ${selected?.store ?? ''}: ${issueDescription}`)}`}
              target="_blank" rel="noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#1b6b3e]/40 bg-[#e8f5ee] px-4 text-[13px] font-bold text-[#0f4c2c]"
            >
              <span className="icon-3d grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#2d8f56] to-[#0f4c2c] text-white"><MessageCircle className="h-4 w-4" /></span>
              {isEn ? 'Send via WhatsApp to the store' : 'إرسال عبر واتساب للمتجر'}
            </a>
          )}
          <div className="border-t border-[#e8f2ec] pt-3">
            <span className="mb-2 block text-[11.5px] font-semibold text-[#5d786a]">
              {isEn
                ? 'If the store does not respond or unjustifiably rejects the claim, you can file an official commercial report'
                : 'في حال عدم استجابة المتجر أو رفضه غير المبرر للمطالبة، يمكنك رفع بلاغ تجاري رسمي'}
            </span>
            <MinistryActionButtons compact />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#dcebe2] bg-[#f7fbf8] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#3f5c4d] hover:bg-[#f4f7f5]"
          >
            {isEn ? 'Cancel' : 'إلغاء'}
          </button>
          <button
            type="submit"
            disabled={warranties.length === 0}
            className="flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-l from-[#1b6b3e] to-[#0f4c2c] px-5 text-[13.5px] font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-50"
          >
            <span className="icon-3d grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#f0cb6c] to-[#d4a63a] text-[#0f4c2c]"><Send className="h-4 w-4 -scale-x-100" /></span>
            {selected?.merchantId
              ? (isEn ? 'Send Claim to Store / Establishment' : 'إرسال المطالبة للمتجر / المنشأة')
              : (isEn ? 'Save Claim' : 'حفظ المطالبة')}
          </button>
        </div>
      </form>
    </div>
  );
}
