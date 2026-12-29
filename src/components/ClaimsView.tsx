import { useState } from 'react';
import { ChevronDown, Copy, FilePlus2, FileText, Share2, Trash2 } from 'lucide-react';
import type { Claim, ClaimStatusKey, MerchantClaimStatusKey } from '../types/warranty';
import { CLAIM_STATUS_META } from '../utils/warrantyLogic';
import { useLanguage } from '../i18n';

const MERCHANT_STATUS_LABEL: Record<MerchantClaimStatusKey, { ar: string; en: string }> = {
  new: { ar: 'جديدة — بانتظار رد المتجر', en: 'New — awaiting store reply' },
  inspecting: { ar: 'قيد الفحص', en: 'Under inspection' },
  fixed_or_replaced: { ar: 'تم الإصلاح أو الاستبدال', en: 'Repaired or replaced' },
  closed: { ar: 'مغلقة', en: 'Closed' },
  // Legacy statuses already stored before the phase-3 workflow.
  under_review: { ar: 'قيد مراجعة التاجر', en: 'Under merchant review' },
  approved: { ar: 'قبلها التاجر', en: 'Approved by the merchant' },
  repairing: { ar: 'قيد الإصلاح لدى التاجر', en: 'Being repaired by the merchant' },
  rejected: { ar: 'رفضها التاجر', en: 'Rejected by the merchant' },
};

interface ClaimsViewProps {
  claims: Claim[];
  onCreateNewClaim: () => void;
  onUpdateClaimStatus: (claimId: string, status: ClaimStatusKey) => void;
  onShareOrPrintClaim: (claim: Claim) => void;
  onCopyComplaintForClaim: (claim: Claim) => void;
  onRequestDeleteClaim: (claim: Claim) => void;
}

export function ClaimsView({
  claims,
  onCreateNewClaim,
  onUpdateClaimStatus,
  onShareOrPrintClaim,
  onCopyComplaintForClaim,
  onRequestDeleteClaim,
}: ClaimsViewProps) {
  const { t, lang, formatDate, formatClaimStatus, formatClaimType } = useLanguage();
  const isEn = lang === 'en';
  const [statusFilter, setStatusFilter] = useState<ClaimStatusKey | 'all'>('all');

  const counts = {
    all: claims.length,
    under_review: claims.filter((c) => c.status === 'under_review').length,
    approved: claims.filter((c) => c.status === 'approved').length,
    completed: claims.filter((c) => c.status === 'completed').length,
    rejected: claims.filter((c) => c.status === 'rejected').length,
  };

  const filtered = statusFilter === 'all'
    ? claims
    : claims.filter((c) => c.status === statusFilter);

  const tabs: Array<{ id: ClaimStatusKey | 'all'; label: string; count: number }> = [
    { id: 'all', label: isEn ? 'All' : 'الكل', count: counts.all },
    { id: 'under_review', label: t.claimStatus.under_review, count: counts.under_review },
    { id: 'approved', label: t.claimStatus.approved, count: counts.approved },
    { id: 'completed', label: t.claimStatus.completed, count: counts.completed },
    { id: 'rejected', label: t.claimStatus.rejected, count: counts.rejected },
  ];

  return (
    <section className="glass-card overflow-hidden">
      <div className="flex flex-col justify-between gap-4 border-b border-[#dcebe2] p-4 sm:flex-row sm:items-center sm:p-5">
        <div
          role="tablist"
          aria-label={isEn ? 'Filter claims by status' : 'تصفية المطالبات حسب الحالة'}
          className="inline-flex w-full overflow-x-auto rounded-xl bg-[#e8f5ee] p-1 sm:w-auto"
        >
          {tabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11.5px] min-[431px]:min-h-[40px] min-[431px]:gap-1.5 min-[431px]:px-3.5 min-[431px]:text-[12px] font-semibold transition-colors ${
                  active
                    ? 'bg-white text-[#0f4c2c] shadow-xs'
                    : 'text-[#3f5c4d] hover:text-[#0f4c2c]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCreateNewClaim}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1b6b3e] px-4 sm:w-auto text-[13px] font-bold text-white transition-colors hover:bg-[#155a34]"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>{t.claims.newClaim}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <FileText className="mb-3 h-10 w-10 text-[#8aa998]" />
          <h3 className="text-[15px] font-semibold text-[#0f4c2c]">
            {claims.length === 0
              ? t.claims.empty
              : isEn
                ? 'No claims match this status'
                : 'لا توجد مطالبات بهذه الحالة'}
          </h3>
          <p className="mt-1 max-w-sm text-[13px] text-[#5d786a]">
            {isEn
              ? 'Create a printable claim file or copy a Ministry of Commerce (1900) complaint.'
              : 'يمكنك إنشاء ملف مطالبة رسمي جاهز للطباعة أو نسخ نص شكوى وزارة التجارة (1900).'}
          </p>
          {claims.length === 0 && (
            <button
              type="button"
              onClick={onCreateNewClaim}
              className="mt-5 min-h-[44px] rounded-xl bg-[#1b6b3e] px-5 text-[13px] font-semibold text-white hover:bg-[#155a34]"
            >
              {t.claims.newClaim}
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[#e8f2ec]">
          {filtered.map((claim) => {
            const st = CLAIM_STATUS_META[claim.status];

            return (
              <li
                key={claim.id}
                className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-[#fbfefd] sm:p-5 lg:flex-row lg:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#1b6b3e]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h3 className="text-[15px] font-bold text-[#0f4c2c]">
                        {claim.warrantyProduct}
                      </h3>
                      <span className="font-mono text-[11px] font-medium text-[#5d786a]" dir="ltr">
                        {claim.refNumber}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#5d786a]">
                      {formatClaimType(claim.type)}
                      <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
                        ·
                      </span>
                      {claim.warrantyBrand} / {claim.store}
                      {claim.invoice && (
                        <>
                          <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono" dir="ltr">
                            {claim.invoice}
                          </span>
                        </>
                      )}
                      <span className="mx-1.5 text-[#c2dccd]" aria-hidden="true">
                        ·
                      </span>
                      {formatDate(claim.createdAt)}
                    </p>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#0f2e20]">
                      {claim.issueDescription}
                    </p>
                    {(claim.merchantStatus || claim.merchantReply || claim.technicalReply) && (
                      <div className="mt-2 rounded-xl bg-[#e8f5ee] px-3 py-2 text-[12.5px] leading-relaxed text-[#0f4c2c]">
                        {claim.merchantStatus && (
                          <p className="font-bold">
                            {isEn ? 'Merchant status: ' : 'حالة المطالبة عند التاجر: '}
                            {MERCHANT_STATUS_LABEL[claim.merchantStatus][isEn ? 'en' : 'ar']}
                          </p>
                        )}
                        {claim.technicalReply && (
                          <p className="mt-0.5">
                            <span className="font-bold">
                              {isEn ? 'Technician reply: ' : 'الرد الفني: '}
                            </span>
                            {claim.technicalReply}
                          </p>
                        )}
                        {claim.merchantReply && claim.merchantReply !== claim.technicalReply && (
                          <p className="mt-0.5">
                            <span className="font-bold">
                              {isEn ? 'Merchant reply: ' : 'رد التاجر: '}
                            </span>
                            {claim.merchantReply}
                          </p>
                        )}
                        {claim.merchantUpdatedAt && (
                          <p className="mt-0.5 text-[11px] text-[#5d786a]">
                            {isEn ? 'Last merchant update: ' : 'آخر تحديث من التاجر: '}
                            <span className="tabular-nums">{formatDate(claim.merchantUpdatedAt.slice(0, 10))}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
                  <div className="relative">
                    <label className="sr-only" htmlFor={`claim-status-${claim.id}`}>
                      {claim.refNumber}
                    </label>
                    <select
                      id={`claim-status-${claim.id}`}
                      value={claim.status}
                      onChange={(e) => onUpdateClaimStatus(claim.id, e.target.value as ClaimStatusKey)}
                      className={`min-h-[44px] appearance-none rounded-xl border border-[#dcebe2] pe-8 ps-3 text-[12px] font-semibold ${st.bgClass} ${st.colorClass}`}
                    >
                      {(Object.keys(CLAIM_STATUS_META) as ClaimStatusKey[]).map((key) => (
                        <option key={key} value={key} className="bg-white text-[#0f2e20]">
                          {formatClaimStatus(key)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className={`pointer-events-none absolute top-1/2 end-2.5 h-3.5 w-3.5 -translate-y-1/2 ${st.colorClass}`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onCopyComplaintForClaim(claim)}
                    title={t.ministry.copyReport}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border sm:flex-initial border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f4c2c] hover:bg-[#e8f5ee]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#1b6b3e]" />
                    <span>{isEn ? 'Report 1900' : 'شكوى 1900'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onShareOrPrintClaim(claim)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border sm:flex-initial border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f4c2c] hover:bg-[#f4f7f5]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Print / Share' : 'تصدير / طباعة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestDeleteClaim(claim)}
                    aria-label={`${t.nav.delete} ${claim.refNumber}`}
                    title={t.nav.delete}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-[#dcebe2] bg-white text-[#5d786a] hover:border-[#f5d0d0] hover:bg-[#fceeee] hover:text-[#c84b4b]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
