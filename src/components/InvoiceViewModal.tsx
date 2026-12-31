import { useEffect, useState } from 'react';
import { FileText, Store, X } from 'lucide-react';
import type { ReceiptAttachment, Warranty } from '../types/warranty';
import { getReceiptFromDB } from '../utils/receiptDb';
import { useLanguage } from '../i18n';

export function InvoiceViewModal({ warranty, onClose }: { warranty: Warranty; onClose: () => void }) {
  const { lang, formatDate, formatSAR } = useLanguage();
  const ar = lang === 'ar';
  const [receipt, setReceipt] = useState<ReceiptAttachment | null>(warranty.receipt ?? null);
  useEffect(() => {
    let alive = true;
    if (!warranty.receipt && warranty.receiptMeta) {
      getReceiptFromDB(warranty.id).then((r) => { if (alive && r) setReceipt(r); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [warranty.id, warranty.receipt, warranty.receiptMeta]);

  const rows: Array<[string, string]> = [
    [ar ? 'المتجر' : 'Store', warranty.store || '—'],
    [ar ? 'الرقم الضريبي' : 'VAT number', (warranty as { vatNumber?: string }).vatNumber || '—'],
    [ar ? 'رقم الفاتورة' : 'Invoice number', warranty.invoice || '—'],
    [ar ? 'تاريخ الشراء' : 'Purchase date', warranty.purchase ? formatDate(warranty.purchase) : '—'],
    [ar ? 'المنتج' : 'Product', warranty.product || '—'],
    ...(warranty.brand ? [[ar ? 'الماركة' : 'Brand', warranty.brand] as [string, string]] : []),
    ...(warranty.serialNumber ? [[ar ? 'الرقم التسلسلي' : 'Serial', warranty.serialNumber] as [string, string]] : []),
    ...(warranty.price ? [[ar ? 'السعر' : 'Price', formatSAR(warranty.price)] as [string, string]] : []),
    ...(warranty.taxAmount ? [[ar ? 'الضريبة' : 'Tax', formatSAR(warranty.taxAmount)] as [string, string]] : []),
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-3 sm:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#d4a63a]/50 bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 bg-gradient-to-l from-[#0f4c2c] to-[#1b6b3e] px-5 py-4 text-white">
          <span className="flex items-center gap-2 text-[15px] font-extrabold">
            <FileText className="h-5 w-5 text-[#f0cb6c]" />
            {ar ? 'عرض الفاتورة' : 'View Invoice'}
          </span>
          <button type="button" onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'} className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 hover:bg-white/25">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          {receipt?.dataUrl ? (
            <img src={receipt.dataUrl} alt={ar ? 'صورة الفاتورة' : 'Invoice image'} className="w-full rounded-2xl border border-[#dcebe2] object-contain" />
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-[#fffaf2] px-3 py-2 text-[12px] font-bold text-[#a5560e]">
              <Store className="h-4 w-4 shrink-0" />
              {ar ? 'لا توجد صورة فاتورة مرفقة، وهذه بيانات الفاتورة المحفوظة:' : 'No invoice image attached; saved invoice data:'}
            </p>
          )}
          <dl className="overflow-hidden rounded-2xl border border-[#dcebe2]">
            {rows.map(([k, v], i) => (
              <div key={k} className={`flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] ${i % 2 ? 'bg-white' : 'bg-[#f7fbf8]'}`}>
                <dt className="shrink-0 font-bold text-[#5d786a]">{k}</dt>
                <dd className="min-w-0 truncate font-extrabold text-[#0f2e20] tabular-nums" dir="auto">{v}</dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={onClose} className="min-h-[46px] w-full rounded-xl bg-[#0f4c2c] text-[14px] font-extrabold text-white hover:bg-[#0b3e26]">
            {ar ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
