import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { Warranty, WarrantyStatusInfo } from '../types/warranty';
import { ProductThumbnail } from './CategoryIcon';
import { isTransferredOut } from '../utils/warrantyLogic';
import { isWarrantyLocked } from '../utils/warrantyLock';
import { useLanguage } from '../i18n';

interface WarrantyTableProps {
  items: Array<{ warranty: Warranty; status: WarrantyStatusInfo }>;
  onOpenDetails: (warranty: Warranty) => void;
  onEdit: (warranty: Warranty) => void;
  onStartClaim: (warranty: Warranty) => void;
}

export function WarrantyTable({
  items,
  onOpenDetails,
  onEdit,
  onStartClaim,
}: WarrantyTableProps) {
  const {
    t,
    lang,
    formatDate,
    formatRemaining,
    formatSAR,
    formatCategory,
    formatWarrantyStatus,
    formatInvoiceStatus,
  } = useLanguage();
  const isEn = lang === 'en';

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-start text-[13px]">
        <thead>
          <tr className="border-b border-[#dcebe2] bg-[#f7fbf8] text-[12px] font-semibold text-[#5d786a]">
            <th className="py-3 ps-5 pe-3 font-semibold">{isEn ? 'Product' : 'المنتج'}</th>
            <th className="px-3 py-3 font-semibold">{isEn ? 'Store' : 'المتجر'}</th>
            <th className="px-3 py-3 font-semibold">{t.warranties.invoiceNo}</th>
            <th className="px-3 py-3 font-semibold">{t.warranties.expiryDate}</th>
            <th className="px-3 py-3 font-semibold">{isEn ? 'Status' : 'الحالة'}</th>
            <th className="min-w-[120px] whitespace-nowrap px-3 py-3 font-semibold">{t.warranties.price}</th>
            <th className="py-3 ps-3 pe-5 text-end font-semibold">{isEn ? 'Actions' : 'إجراءات'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e8f2ec]">
          {items.map(({ warranty, status }) => {
            const Icon =
              status.key === 'active'
                ? CheckCircle2
                : status.key === 'warning'
                  ? AlertTriangle
                  : XCircle;
            const colorClass =
              status.key === 'active'
                ? 'text-[#198754]'
                : status.key === 'warning'
                  ? 'text-[#a5560e]'
                  : 'text-[#c84b4b]';
            const isSuspicious = warranty.verificationStatus === 'warning';
            const lifecycle = warranty.invoiceStatus;

            return (
              <tr key={warranty.id} className="transition-colors hover:bg-[#f7fbf8]">
                <td className="py-3 ps-5 pe-3">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(warranty)}
                    className="flex items-center gap-3 text-start"
                  >
                    <ProductThumbnail
                      warranty={warranty}
                      compact
                      className="h-10 w-10 shrink-0 rounded-lg border border-[#dcebe2]"
                    />
                    <span className="min-w-0">
                      <span className="block max-w-[200px] truncate font-bold text-[#0f5132]">
                        {warranty.product}
                      </span>
                      <span className="block text-[11px] text-[#5d786a]">
                        {warranty.brand} · {formatCategory(warranty.category)}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1">
                        {isSuspicious ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#fceeee] px-1.5 py-0.5 text-[10px] font-bold text-[#b42318]">
                            <ShieldAlert className="h-3 w-3" />
                            <span>{t.verification.warningShort}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#e8f5ee] px-1.5 py-0.5 text-[10px] font-bold text-[#0f5132]">
                            <ShieldCheck className="h-3 w-3 text-[#198754]" />
                            <span>{t.verification.verified}</span>
                          </span>
                        )}
                        {warranty.transferred && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#e8f5ee] px-1.5 py-0.5 text-[10px] font-bold text-[#0f5132]">
                            <ArrowLeftRight className="h-2.5 w-2.5" />
                            <span>{t.transfer.badgeTransferred}</span>
                          </span>
                        )}
                        {lifecycle && lifecycle !== 'valid' && (
                          <span className="rounded bg-[#fff4e6] px-1.5 py-0.5 text-[10px] font-bold text-[#a5560e]">
                            {formatInvoiceStatus(lifecycle)}
                          </span>
                        )}
                        {warranty.issuedByMerchant &&
                          warranty.consumerAcceptanceStatus === 'pending_acceptance' && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#fff0d9] px-1.5 py-0.5 text-[10px] font-extrabold text-[#a5560e]">
                              <Clock className="h-2.5 w-2.5" />
                              <span>{isEn ? 'Pending Acceptance' : 'بانتظار القبول'}</span>
                            </span>
                          )}
                        {warranty.issuedByMerchant &&
                          warranty.consumerAcceptanceStatus === 'accepted' && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#e8f5ee] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0f5132]">
                              <CheckCircle2 className="h-2.5 w-2.5 text-[#198754]" />
                              <span>{isEn ? 'Accepted & Verified' : 'مقبول وموثّق'}</span>
                            </span>
                          )}
                        {warranty.consumerAcceptanceStatus === 'rejected' && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#fceeee] px-1.5 py-0.5 text-[10px] font-extrabold text-[#b42318]">
                            <XCircle className="h-2.5 w-2.5" />
                            <span>{isEn ? 'Rejected' : 'مرفوض'}</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-[#0f2e20]">
                  <span className="inline-flex items-center gap-1">
                    <span>{warranty.store}</span>
                    {warranty.verifiedStore && (
                      <BadgeCheck
                        className="h-4 w-4 shrink-0 text-[#198754]"
                        aria-label={t.warranties.verifiedStoreBadge}
                      />
                    )}
                  </span>
                </td>
                <td
                  className="px-3 py-3 text-start font-mono text-[12px] text-[#3f5c4d] whitespace-nowrap"
                  dir="ltr"
                >
                  {warranty.invoice || '—'}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className="block font-medium tabular-nums text-[#0f2e20]">
                    {formatDate(status.endDate)}
                  </span>
                  <span className="block text-[11px] tabular-nums text-[#5d786a]">
                    {formatRemaining(status)}
                  </span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1.5 font-semibold ${colorClass}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{isTransferredOut(warranty) ? (isEn ? 'Transferred to new buyer' : 'منقول لمشتري جديد') : formatWarrantyStatus(status.key)}</span>
                  </span>
                </td>
                <td className="min-w-[120px] whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-[#0f2e20]">
                  {formatSAR(warranty.price)}
                </td>
                <td className="py-3 ps-3 pe-5">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(warranty)}
                      aria-label={`${t.warranties.viewDetails} ${warranty.product}`}
                      title={t.warranties.viewDetails}
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#3f5c4d] hover:bg-[#e8f5ee] hover:text-[#0f5132]"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    {!isTransferredOut(warranty) && (<button
                      type="button"
                      onClick={() => onEdit(warranty)}
                      aria-label={`${t.nav.edit} ${warranty.product}`}
                      title={isWarrantyLocked(warranty) ? (isEn ? 'Edit notes only — core locked' : 'تعديل الملاحظات فقط — البيانات مقفلة') : t.nav.edit}
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#3f5c4d] hover:bg-[#e8f5ee] hover:text-[#0f5132]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>)}
                    {!isTransferredOut(warranty) && (<button
                      type="button"
                      onClick={() => onStartClaim(warranty)}
                      aria-label={`${t.warranties.createClaim} ${warranty.product}`}
                      title={t.warranties.createClaim}
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#198754] hover:bg-[#e8f5ee]"
                    >
                      <FilePlus2 className="h-4 w-4" />
                    </button>)}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
