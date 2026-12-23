import { AlertTriangle, BadgeCheck, CheckCircle2, Eye, FilePlus2, Pencil, XCircle } from 'lucide-react';
import type { Warranty, WarrantyStatusInfo } from '../types/warranty';
import {
  formatArabicDate,
  formatRemainingText,
  formatSAR,
} from '../utils/warrantyLogic';
import { ProductThumbnail } from './CategoryIcon';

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
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-collapse text-right text-[13px]">
        <thead>
          <tr className="border-b border-[#dcebe2] bg-[#f7fbf8] text-[12px] font-semibold text-[#5d786a]">
            <th className="py-3 pr-5 pl-3 font-semibold">المنتج</th>
            <th className="px-3 py-3 font-semibold">المتجر</th>
            <th className="px-3 py-3 font-semibold">رقم الفاتورة</th>
            <th className="px-3 py-3 font-semibold">تاريخ الانتهاء</th>
            <th className="px-3 py-3 font-semibold">الحالة</th>
            <th className="px-3 py-3 font-semibold">القيمة</th>
            <th className="py-3 pl-5 pr-3 text-left font-semibold">إجراءات</th>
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

            return (
              <tr key={warranty.id} className="transition-colors hover:bg-[#f7fbf8]">
                <td className="py-3 pr-5 pl-3">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(warranty)}
                    className="flex items-center gap-3 text-right"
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
                        {warranty.brand} · {warranty.category}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-[#0f2e20]">
                  <span className="inline-flex items-center gap-1">
                    <span>{warranty.store}</span>
                    {warranty.verifiedStore && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-[#198754]" aria-label="متجر معتمد" />
                    )}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-mono text-[12px] text-[#3f5c4d] whitespace-nowrap" dir="ltr">
                  {warranty.invoice || '—'}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className="block font-medium tabular-nums text-[#0f2e20]">
                    {formatArabicDate(status.endDate)}
                  </span>
                  <span className="block text-[11px] tabular-nums text-[#5d786a]">
                    {formatRemainingText(status)}
                  </span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1.5 font-semibold ${colorClass}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{status.label}</span>
                  </span>
                </td>
                <td className="px-3 py-3 font-semibold tabular-nums text-[#0f2e20] whitespace-nowrap">
                  {formatSAR(warranty.price)}
                </td>
                <td className="py-3 pl-5 pr-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(warranty)}
                      aria-label={`عرض تفاصيل ${warranty.product}`}
                      title="عرض التفاصيل"
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#3f5c4d] hover:bg-[#e8f5ee] hover:text-[#0f5132]"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(warranty)}
                      aria-label={`تعديل ${warranty.product}`}
                      title="تعديل"
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#3f5c4d] hover:bg-[#e8f5ee] hover:text-[#0f5132]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartClaim(warranty)}
                      aria-label={`إنشاء مطالبة لـ ${warranty.product}`}
                      title="إنشاء مطالبة"
                      className="grid h-9 w-9 place-items-center rounded-lg text-[#198754] hover:bg-[#e8f5ee]"
                    >
                      <FilePlus2 className="h-4 w-4" />
                    </button>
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
