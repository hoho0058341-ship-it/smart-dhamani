import { useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  MapPin,
  Phone,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type {
  MerchantBranch,
  MerchantSettings,
  Warranty,
  WarrantyCategory,
  WarrantyStatusKey,
} from '../../types/warranty';
import { formatArabicDate, formatSAR, getWarrantyStatus } from '../../utils/warrantyLogic';
import { triggerFileDownload } from '../../utils/storage';

interface MerchantWarrantiesTabProps {
  merchantName: string;
  warranties: Warranty[];
  branches: MerchantBranch[];
  settings: MerchantSettings;
  onIssueWarranty: (payload: {
    consumerPhone: string;
    product: string;
    invoice: string;
    months: number;
    category: WarrantyCategory;
    price: string;
    brand: string;
    serialNumber?: string;
    branch?: string;
    notes?: string;
  }) => Warranty;
  onDeleteWarranty: (warranty: Warranty) => void;
  onSwitchToConsumer: (phone?: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: WarrantyCategory[] = [
  'إلكترونيات',
  'أجهزة منزلية',
  'أثاث',
  'سيارات ومركبات',
  'أخرى',
];

export function MerchantWarrantiesTab({
  merchantName,
  warranties,
  branches,
  settings,
  onIssueWarranty,
  onDeleteWarranty,
  onSwitchToConsumer,
  onNotify,
}: MerchantWarrantiesTabProps) {
  const suggestedInvoice = () =>
    `${settings.invoicePrefix || 'INV-2026-'}${String(101 + warranties.length).padStart(3, '0')}`;

  const [issuePhone, setIssuePhone] = useState('0501234567');
  const [issueProduct, setIssueProduct] = useState('');
  const [issueBrand, setIssueBrand] = useState('');
  const [issueInvoice, setIssueInvoice] = useState(suggestedInvoice);
  const [issueSerial, setIssueSerial] = useState('');
  const [issuePrice, setIssuePrice] = useState('');
  const [issueCategory, setIssueCategory] = useState<WarrantyCategory>('أجهزة منزلية');
  const [issueMonths, setIssueMonths] = useState(String(settings.defaultWarrantyMonths || 24));
  const [issueBranch, setIssueBranch] = useState(branches[0]?.name || '');
  const [issueNotes, setIssueNotes] = useState('');
  const [error, setError] = useState('');
  const [lastIssued, setLastIssued] = useState<{
    id: string;
    phone: string;
    product: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WarrantyStatusKey | 'all'>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return warranties.filter((w) => {
      const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
      if (statusFilter !== 'all' && st.key !== statusFilter) return false;
      if (!q) return true;
      return (
        w.product.toLowerCase().includes(q) ||
        w.invoice.toLowerCase().includes(q) ||
        (w.consumerPhone && w.consumerPhone.includes(q)) ||
        (w.serialNumber && w.serialNumber.toLowerCase().includes(q))
      );
    });
  }, [warranties, searchQuery, statusFilter, settings.autoNotifyExpiringDays]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const phone = issuePhone.trim();
    const product = issueProduct.trim();
    const invoice = issueInvoice.trim();
    if (!phone || !product || !invoice) {
      setError('يرجى تعبئة رقم جوال المستهلك واسم المنتج ورقم الفاتورة.');
      return;
    }

    const created = onIssueWarranty({
      consumerPhone: phone,
      product,
      invoice,
      months: Number(issueMonths) || settings.defaultWarrantyMonths || 24,
      category: issueCategory,
      price: issuePrice.trim(),
      brand: issueBrand.trim() || merchantName,
      serialNumber: issueSerial.trim() || undefined,
      branch: issueBranch || undefined,
      notes: issueNotes.trim() || settings.receiptFooterNote,
    });

    setLastIssued({ id: created.id, phone, product: created.product });
    setIssueProduct('');
    setIssueSerial('');
    setIssuePrice('');
    setIssueBrand('');
    setIssueNotes('');
    setIssueInvoice(
      `${settings.invoicePrefix || 'INV-2026-'}${String(102 + warranties.length).padStart(3, '0')}`
    );
  };

  const handleExportCSV = () => {
    const header = [
      'رقم الضمان',
      'المنتج',
      'العلامة',
      'الفرع',
      'رقم الفاتورة',
      'الرقم التسلسلي',
      'جوال العميل',
      'تاريخ الإصدار',
      'المدة بالأشهر',
      'السعر ر.س',
      'الحالة',
    ];
    const rows = warranties.map((w) => {
      const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
      return [
        w.id,
        w.product,
        w.brand,
        w.branch || '',
        w.invoice,
        w.serialNumber || '',
        w.consumerPhone || '',
        w.purchase,
        String(w.months),
        w.price || '',
        st.label,
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
    });
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    triggerFileDownload(csv, `merchant-warranties-${Date.now()}.csv`, 'text/csv;charset=utf-8');
    onNotify('تم تصدير سجل الضمانات بصيغة CSV');
  };

  const handleCopySummary = async (w: Warranty) => {
    const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
    const text = [
      `شهادة ضمان رقمي — ${merchantName}`,
      `رقم الضمان: ${w.id}`,
      `المنتج: ${w.product}`,
      `رقم الفاتورة: ${w.invoice}`,
      `جوال العميل: ${w.consumerPhone || '—'}`,
      `مدة الضمان: ${w.months} شهراً (ينتهي: ${formatArabicDate(st.endDate)})`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify('تم نسخ ملخص الضمان الرقمي');
    } catch {
      onNotify('تعذر النسخ التلقائي', 'error');
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.02fr_0.98fr]">
      {/* Issue Digital Warranty Form */}
      <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
            <PlusCircle className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">
              إصدار ضمان رقمي لعميل
            </h2>
            <p className="text-[12px] text-[#5d786a]">
              تُطبّق تلقائياً مدة الضمان الافتراضية ({settings.defaultWarrantyMonths} شهراً) وبادئة الفاتورة من الإعدادات.
            </p>
          </div>
        </div>

        {lastIssued && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b4dcc7] bg-[#e8f5ee] px-3.5 py-3 text-[13px] text-[#0f5132]">
            <span className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#198754]" />
              <span>
                تم إصدار ({lastIssued.id}) لـ {lastIssued.product} للعميل{' '}
                <span className="font-mono" dir="ltr">
                  {lastIssued.phone}
                </span>
              </span>
            </span>
            <button
              type="button"
              onClick={() => onSwitchToConsumer(lastIssued.phone)}
              className="rounded-lg bg-[#198754] px-2.5 py-1 text-[12px] font-bold text-white hover:bg-[#146c43]"
            >
              معاينة في حساب العميل
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-medium text-[#b42318]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="issue-phone"
                className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
              >
                <Phone className="h-3.5 w-3.5 text-[#198754]" />
                <span>رقم جوال المستهلك</span>
              </label>
              <input
                id="issue-phone"
                type="tel"
                dir="ltr"
                value={issuePhone}
                onChange={(e) => setIssuePhone(e.target.value)}
                placeholder="0501234567"
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-right font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
              />
            </div>

            <div>
              <label
                htmlFor="issue-branch"
                className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#198754]" />
                <span>الفرع المُصدر</span>
              </label>
              <select
                id="issue-branch"
                value={issueBranch}
                onChange={(e) => setIssueBranch(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              >
                <option value="">الفرع الافتراضي</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name} ({b.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="issue-product" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
              اسم المنتج
            </label>
            <input
              id="issue-product"
              type="text"
              value={issueProduct}
              onChange={(e) => setIssueProduct(e.target.value)}
              placeholder="مثال: شاشة سامسونج 55 بوصة"
              className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-invoice" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                رقم الفاتورة
              </label>
              <input
                id="issue-invoice"
                type="text"
                dir="ltr"
                value={issueInvoice}
                onChange={(e) => setIssueInvoice(e.target.value)}
                placeholder="INV-2026-104"
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-right font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="issue-months" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                مدة الضمان
              </label>
              <select
                id="issue-months"
                value={issueMonths}
                onChange={(e) => setIssueMonths(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
              >
                <option value="12">سنة واحدة (12 شهراً)</option>
                <option value="24">سنتان (24 شهراً)</option>
                <option value="36">3 سنوات (36 شهراً)</option>
                <option value="60">5 سنوات (60 شهراً)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="issue-brand" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                العلامة التجارية
              </label>
              <input
                id="issue-brand"
                type="text"
                value={issueBrand}
                onChange={(e) => setIssueBrand(e.target.value)}
                placeholder="Samsung"
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="issue-price" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                السعر (ر.س)
              </label>
              <input
                id="issue-price"
                type="number"
                min="0"
                step="0.01"
                value={issuePrice}
                onChange={(e) => setIssuePrice(e.target.value)}
                placeholder="2499"
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 font-mono text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="issue-cat" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                التصنيف
              </label>
              <select
                id="issue-cat"
                value={issueCategory}
                onChange={(e) => setIssueCategory(e.target.value as WarrantyCategory)}
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-2.5 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-serial" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                الرقم التسلسلي (اختياري)
              </label>
              <input
                id="issue-serial"
                type="text"
                dir="ltr"
                value={issueSerial}
                onChange={(e) => setIssueSerial(e.target.value)}
                placeholder="SN-982341"
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-right font-mono text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="issue-notes" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                ملاحظة الضمان (اختياري)
              </label>
              <input
                id="issue-notes"
                type="text"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="شامل القطع والعمالة"
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#146c43]"
          >
            <PlusCircle className="h-5 w-5" />
            <span>إصدار وإرسال لحساب العميل</span>
          </button>
        </form>
      </section>

      {/* Issued Warranties Directory */}
      <section className="dhamani-card flex flex-col border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f5ee] text-[#0f5132]">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-[#0f5132]">سجل الضمانات الصادرة</h2>
              <p className="text-[12px] text-[#5d786a]">{warranties.length} ضمان مسجّل</p>
            </div>
          </div>
          {warranties.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              <Download className="h-3.5 w-3.5 text-[#198754]" />
              <span>تصدير CSV</span>
            </button>
          )}
        </div>

        {warranties.length > 0 && (
          <div className="mb-3.5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالمنتج، الفاتورة، التسلسلي، أو جوال العميل..."
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] pr-9 pl-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'الكل' },
                { id: 'active' as const, label: 'نشطة' },
                { id: 'warning' as const, label: 'تنتهي قريباً' },
                { id: 'expired' as const, label: 'منتهية' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold transition-colors ${
                    statusFilter === st.id
                      ? 'bg-[#0f5132] text-white'
                      : 'bg-[#edf6f0] text-[#3f5c4d] hover:bg-[#e0efe6]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] px-4 py-12 text-center">
            <ShieldCheck className="mb-2.5 h-10 w-10 text-[#97bfa9]" />
            <p className="text-[14px] font-bold text-[#0f5132]">
              {warranties.length === 0 ? 'لم تصدر أي ضمانات بعد' : 'لا توجد ضمانات مطابقة للبحث'}
            </p>
            <p className="mt-1 text-[12px] text-[#5d786a]">
              استخدم النموذج المقابل لإصدار أول ضمان رقمي وسيظهر فوراً في حساب العميل.
            </p>
          </div>
        ) : (
          <div className="max-h-[520px] space-y-3 overflow-y-auto pl-1">
            {filtered.map((w) => {
              const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
              return (
                <article
                  key={w.id}
                  className="rounded-2xl border border-[#dcebe2] border-r-4 border-r-[#198754] bg-[#fbfefd] p-3.5 transition-shadow hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-extrabold text-[#0f2e20]">
                        {w.product}
                      </h3>
                      <p className="text-[11.5px] text-[#5d786a]">
                        {w.brand}
                        {w.branch ? ` • ${w.branch}` : ''}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                        st.key === 'active'
                          ? 'bg-[#e8f5ee] text-[#146c43]'
                          : st.key === 'warning'
                            ? 'bg-[#fff4e6] text-[#a5560e]'
                            : 'bg-[#fceeee] text-[#c84b4b]'
                      }`}
                    >
                      <BadgeCheck className="h-3 w-3" />
                      <span>
                        {st.label} · {w.months} ش
                      </span>
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-1 text-[12px] text-[#5d786a] sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#198754]" />
                      <span className="font-mono font-semibold text-[#0f2e20]" dir="ltr">
                        {w.consumerPhone || 'غير محدد'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-[#198754]" />
                      <span className="font-mono font-semibold text-[#0f2e20]" dir="ltr">
                        {w.invoice}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#198754]" />
                      <span>الإصدار: {formatArabicDate(w.purchase)}</span>
                    </div>
                    {w.price && (
                      <div className="font-extrabold text-[#0f5132]">{formatSAR(w.price)}</div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#e8f2ec] pt-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopySummary(w)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#dcebe2] bg-white px-2.5 text-[11.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                    >
                      <Copy className="h-3 w-3 text-[#198754]" />
                      <span>نسخ الشهادة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWarranty(w)}
                      aria-label={`حذف ضمان ${w.product}`}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-bold text-[#c84b4b] hover:bg-[#fceeee]"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
