import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Megaphone,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Claim, Warranty } from '../../types/warranty';
import { formatArabicDate, formatSAR, getWarrantyStatus } from '../../utils/warrantyLogic';
import { triggerFileDownload } from '../../utils/storage';

interface MerchantCustomersTabProps {
  warranties: Warranty[];
  claims: Claim[];
  warningDays: number;
  onSendOfferToPhone: (phone: string) => void;
  onNotify: (msg: string) => void;
}

interface CustomerSummary {
  phone: string;
  totalWarranties: number;
  activeCount: number;
  expiringCount: number;
  openClaimsCount: number;
  totalSpent: number;
  lastPurchase: string;
  products: string[];
}

export function MerchantCustomersTab({
  warranties,
  claims,
  warningDays,
  onSendOfferToPhone,
  onNotify,
}: MerchantCustomersTabProps) {
  const [query, setQuery] = useState('');

  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();
    for (const w of warranties) {
      const phone = w.consumerPhone?.trim() || 'غير مسجل';
      const st = getWarrantyStatus(w, warningDays);
      const price = Number.parseFloat(w.price);
      const existing = map.get(phone) ?? {
        phone,
        totalWarranties: 0,
        activeCount: 0,
        expiringCount: 0,
        openClaimsCount: 0,
        totalSpent: 0,
        lastPurchase: w.purchase,
        products: [],
      };
      existing.totalWarranties += 1;
      if (st.key === 'active') existing.activeCount += 1;
      if (st.key === 'warning') existing.expiringCount += 1;
      if (Number.isFinite(price) && price > 0) existing.totalSpent += price;
      if (w.purchase > existing.lastPurchase) existing.lastPurchase = w.purchase;
      if (!existing.products.includes(w.product)) existing.products.push(w.product);
      map.set(phone, existing);
    }

    for (const c of claims) {
      if (c.status !== 'under_review') continue;
      const key = c.contactPhone.trim();
      const target = map.get(key);
      if (target) target.openClaimsCount += 1;
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [warranties, claims, warningDays]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.phone.includes(q) || c.products.some((p) => p.toLowerCase().includes(q))
    );
  }, [customers, query]);

  const handleExport = () => {
    const header = [
      'رقم الجوال',
      'عدد الضمانات',
      'الضمانات النشطة',
      'قريب الانتهاء',
      'المشتريات ر.س',
      'آخر شراء',
    ];
    const rows = customers.map((c) =>
      [
        c.phone,
        c.totalWarranties,
        c.activeCount,
        c.expiringCount,
        c.totalSpent,
        c.lastPurchase,
      ].join(',')
    );
    triggerFileDownload(
      '\uFEFF' + [header.join(','), ...rows].join('\n'),
      `merchant-customers-${Date.now()}.csv`,
      'text/csv;charset=utf-8'
    );
    onNotify('تم تصدير سجل العملاء بصيغة CSV');
  };

  return (
    <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f5ee] text-[#0f5132]">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">سجل العملاء</h2>
            <p className="text-[12px] text-[#5d786a]">
              يتجمع تلقائياً من الضمانات الرقمية الصادرة مع إمكانية إرسال عرض خاص لكل عميل.
            </p>
          </div>
        </div>
        {customers.length > 0 && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
          >
            <Download className="h-3.5 w-3.5 text-[#198754]" />
            <span>تصدير CSV</span>
          </button>
        )}
      </div>

      {customers.length > 0 && (
        <div className="relative mb-4 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث برقم جوال العميل أو اسم المنتج..."
            className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pr-9 pl-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] px-4 py-12 text-center">
          <Users className="mx-auto mb-2.5 h-10 w-10 text-[#97bfa9]" />
          <p className="text-[14px] font-bold text-[#0f5132]">
            {customers.length === 0 ? 'لا يوجد عملاء مسجّلون بعد' : 'لا توجد نتائج مطابقة'}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5d786a]">
            بمجرد إصدار أول ضمان رقمي من قسم «إصدار الضمانات» سيظهر ملف العميل هنا تلقائياً.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((customer) => (
            <article
              key={customer.phone}
              className="flex flex-col justify-between rounded-2xl border border-[#dcebe2] bg-[#fbfefd] p-4 transition-shadow hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
                      <Phone className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h3 className="font-mono text-[15px] font-extrabold text-[#0f2e20]" dir="ltr">
                        {customer.phone}
                      </h3>
                      <p className="text-[11.5px] text-[#5d786a]">
                        آخر شراء: {formatArabicDate(customer.lastPurchase)}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#e8f5ee] px-2.5 py-1 text-[12px] font-extrabold text-[#0f5132] tabular-nums">
                    {formatSAR(customer.totalSpent)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-[11.5px] font-bold">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[#0f5132] border border-[#e3efe8]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#198754]" />
                    <span>{customer.totalWarranties} ضمانات</span>
                  </span>
                  {customer.expiringCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#fff4e6] px-2.5 py-1 text-[#a5560e]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{customer.expiringCount} ينتهي قريباً</span>
                    </span>
                  )}
                </div>

                <p className="mt-2 truncate text-[12px] text-[#5d786a]">
                  المنتجات: {customer.products.join(' · ')}
                </p>
              </div>

              {customer.phone !== 'غير مسجل' && (
                <div className="mt-3.5 flex items-center justify-end gap-2 border-t border-[#e8f2ec] pt-3">
                  <a
                    href={`tel:${customer.phone}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#198754]" />
                    <span>اتصال</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onSendOfferToPhone(customer.phone)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#198754] px-3.5 text-[12px] font-bold text-white hover:bg-[#146c43]"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>إرسال عرض خاص</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
