import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  MapPin,
  Phone,
  PlusCircle,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import type {
  InvoiceLifecycleStatus,
  MerchantBranch,
  MerchantSettings,
  PortalSession,
  SecurityAlertEvent,
  Warranty,
  WarrantyCategory,
  WarrantyStatusKey,
} from '../../types/warranty';
import { formatWarrantyUsage, getWarrantyStatus, maskPhone } from '../../utils/warrantyLogic';
import { formatTransferDateTime } from '../../utils/transferTime';
import { triggerFileDownload } from '../../utils/storage';
import { findDuplicateSerial } from '../../utils/zatcaDecoder';
import {
  encodeIssuedWarrantyBackupQR,
  issueAndSendWarranty,
  normalizePhoneNumber,
  type ConsumerIdentityQRPayload,
} from '../../services/warrantyTransferService';
import { CustomerQRScannerModal } from '../CustomerQRScannerModal';
import { IssuedWarrantyQRModal } from '../IssuedWarrantyQRModal';
import { useLanguage } from '../../i18n';
import { AddWarrantyIcon, MyWarrantiesIcon, WhatsAppIcon } from '../AppIcons';
import { buildMerchantWarrantyWhatsAppUrl } from '../../utils/merchantWhatsApp';
import { SuggestionField } from '../QuickChips';
import { OPTIONAL_PLACEHOLDER_AR, OPTIONAL_PLACEHOLDER_EN } from '../../utils/quickChips';

interface MerchantWarrantiesTabProps {
  merchantName: string;
  session: PortalSession;
  warranties: Warranty[];
  allWarranties: Warranty[];
  branches: MerchantBranch[];
  settings: MerchantSettings;
  onSaveIssuedWarranty: (warranty: Warranty) => void;
  onUpdateInvoiceStatus: (warrantyId: string, status: InvoiceLifecycleStatus) => void;
  onLogSecurityAlert: (alert: Omit<SecurityAlertEvent, 'id' | 'createdAt'>) => void;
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
  session,
  warranties,
  allWarranties,
  branches,
  settings,
  onSaveIssuedWarranty,
  onUpdateInvoiceStatus,
  onLogSecurityAlert,
  onDeleteWarranty,
  onSwitchToConsumer,
  onNotify,
}: MerchantWarrantiesTabProps) {
  const {
    t,
    lang,
    formatDate,
    formatSAR,
    formatCategory,
    formatWarrantyStatus,
    formatInvoiceStatus,
    formatDuration,
    formatWarrantyDuration,
  } = useLanguage();
  const isEn = lang === 'en';

  const suggestedInvoice = () =>
    `${settings.invoicePrefix || 'INV-2026-'}${String(101 + warranties.length).padStart(3, '0')}`;

  // Delivery method tabs: manual phone vs Scan Customer QR
  const [issueStep, setIssueStep] = useState<1 | 2>(1);
  const [deliveryMode, setDeliveryMode] = useState<'phone' | 'qr'>('qr');
  const [customerScannerOpen, setCustomerScannerOpen] = useState(false);
  const [scannedCustomer, setScannedCustomer] = useState<ConsumerIdentityQRPayload | null>(null);

  // Duration unit: months vs years
  const [durationUnit, setDurationUnit] = useState<'days' | 'months' | 'years'>('months');
  const [durationValue, setDurationValue] = useState(String(settings.defaultWarrantyMonths || 24));

  // Form fields
  const [issuePhone, setIssuePhone] = useState('');
  const [issueProduct, setIssueProduct] = useState('');
  const [issueBrand, setIssueBrand] = useState('');
  const [issueInvoice, setIssueInvoice] = useState(suggestedInvoice);
  const [issueSerial, setIssueSerial] = useState('');
  const [issuePrice, setIssuePrice] = useState('');
  const [issueCategory, setIssueCategory] = useState<WarrantyCategory>('أجهزة منزلية');
  const [issueKind, setIssueKind] = useState<'product' | 'service'>('product');
  const [issueBranch, setIssueBranch] = useState(branches[0]?.name || '');
  const [issueNotes, setIssueNotes] = useState('');
  const [issuePartNumber, setIssuePartNumber] = useState('');
  const [issueStorePhone, setIssueStorePhone] = useState(settings.supportPhone || '');
  const [issuePurchase, setIssuePurchase] = useState(() => new Date().toISOString().slice(0, 10));
  const [serialScannerOpen, setSerialScannerOpen] = useState(false);
  const [correcting, setCorrecting] = useState<Warranty | null>(null);
  const [error, setError] = useState('');

  // Backup QR confirmation modal
  const [whatsAppSendingId, setWhatsAppSendingId] = useState<string | null>(null);

  const handleSendWhatsApp = (w: Warranty) => {
    if (whatsAppSendingId) return;
    setWhatsAppSendingId(w.id);
    const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
    const url = buildMerchantWarrantyWhatsAppUrl(
      {
        product: w.product,
        store: merchantName,
        invoice: w.invoice,
        purchaseDate: formatDate(w.purchase),
        expiryDate: formatDate(st.endDate),
        statusLabel: formatWarrantyStatus(st.key),
        usageLabel: formatWarrantyUsage(w, isEn ? 'en' : 'ar'),
      },
      isEn ? 'en' : 'ar'
    );
    window.open(url, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => setWhatsAppSendingId(null), 3000);
  };

  const [backupModalState, setBackupModalState] = useState<{
    open: boolean;
    warranty: Warranty | null;
    qrString: string;
  }>({ open: false, warranty: null, qrString: '' });

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WarrantyStatusKey | 'all'>('all');

  const duplicateSerialMatch = useMemo(
    () => (issueSerial.trim() ? findDuplicateSerial(allWarranties.filter((w) => w.id !== correcting?.id), issueSerial.trim()) : null),
    [allWarranties, issueSerial, correcting]
  );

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

  const handleCustomerQRDetected = (customer: ConsumerIdentityQRPayload) => {
    setScannedCustomer(customer);
    setIssuePhone(customer.phone);
    setDeliveryMode('qr');
    onNotify(
      isEn
        ? `Customer captured: ${customer.phone}`
        : `تم التقاط حساب المستهلك: ${customer.phone}`
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const rawDuration = Math.max(1, Number(durationValue) || settings.defaultWarrantyMonths || 12);
    const months = durationUnit === 'days' ? 0 : durationUnit === 'years' ? rawDuration * 12 : rawDuration;
    const warrantyDays = durationUnit === 'days' ? Math.min(3650, Math.trunc(rawDuration)) : undefined;

    const result = issueAndSendWarranty({
      merchantSession: session,
      merchantSettings: settings,
      existingWarranties: allWarranties,
      input: {
        consumerPhone: issuePhone,
        consumerAccountId: scannedCustomer?.accountId,
        product: issueProduct,
        invoice: issueInvoice,
        months,
        warrantyDays,
        category: issueCategory,
        warrantyKind: issueKind,
        price: issuePrice,
        brand: issueBrand,
        serialNumber: issueSerial,
        partNumber: issuePartNumber,
        storePhone: issueStorePhone,
        branch: issueBranch,
        notes: issueNotes,
        purchase: issuePurchase,
        previousAttemptId: correcting?.id,
      },
    });

    if (!result.ok || !result.warranty) {
      if (result.errorCode === 'missing_fields') {
        setError(
          isEn
            ? 'Please enter the consumer mobile number to send the accept link.'
            : 'يرجى تعبئة رقم جوال المستهلك لإرسال رابط القبول.'
        );
      } else if (result.errorCode === 'duplicate_serial') {
        setError(t.antiFraud.duplicateSerialAlert);
        onLogSecurityAlert({
          kind: 'duplicate_serial',
          store: merchantName,
          invoice: issueInvoice.trim(),
          serialNumber: issueSerial.trim(),
          message: t.antiFraud.duplicateSerialAlert,
        });
      } else if (result.errorCode === 'duplicate_invoice') {
        setError(t.antiFraud.duplicateInvoiceAlert);
        onLogSecurityAlert({
          kind: 'duplicate_invoice',
          store: merchantName,
          invoice: issueInvoice.trim(),
          vatNumber: settings.vatNumber,
          message: t.antiFraud.duplicateInvoiceAlert,
        });
      }
      return;
    }

    onSaveIssuedWarranty(result.warranty);
    setIssueStep(1);
    setCorrecting(null);
    setBackupModalState({
      open: true,
      warranty: result.warranty,
      qrString: result.backupQRString || '',
    });

    // Reset form fields for next checkout
    setIssueProduct('');
    setIssueSerial('');
    setIssuePrice('');
    setIssueBrand('');
    setIssuePartNumber('');
    setIssueNotes('');
    setScannedCustomer(null);
    setIssueInvoice(
      `${settings.invoicePrefix || 'INV-2026-'}${String(102 + warranties.length).padStart(3, '0')}`
    );
  };

  const handleOpenExistingBackupQR = (w: Warranty) => {
    const code = w.claimCode || `DHM-ISS-${new Date().getFullYear()}-${w.id.slice(-4).toUpperCase()}`;
    const exp = w.claimExpiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const qrString = encodeIssuedWarrantyBackupQR(w, code, exp);
    setBackupModalState({
      open: true,
      warranty: { ...w, claimCode: code, claimExpiresAt: exp },
      qrString,
    });
  };

  const handleExportCSV = () => {
    const header = isEn
      ? [
          'Warranty ID',
          'Product',
          'Brand',
          'Branch',
          'Invoice No.',
          'Serial/IMEI',
          'Customer Phone',
          'Issue Date',
          'Duration (Months)',
          'Price (SAR)',
          'Warranty Status',
          'Delivery Status',
        ]
      : [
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
          'حالة الضمان',
          'حالة الإرسال',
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
        maskPhone(w.consumerPhone),
        w.purchase,
        String(w.months),
        w.price || '',
        formatWarrantyStatus(st.key),
        w.deliveryStatus || 'delivered',
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
    });
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    triggerFileDownload(csv, `merchant-warranties-${Date.now()}.csv`, 'text/csv;charset=utf-8');
    onNotify(isEn ? 'Warranties exported as CSV' : 'تم تصدير سجل الضمانات بصيغة CSV');
  };

  const handleCopySummary = async (w: Warranty) => {
    const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
    const text = isEn
      ? [
          `Digital Warranty Certificate — ${merchantName}`,
          `Warranty ID: ${w.id}`,
          `Product: ${w.product}`,
          `Invoice: ${w.invoice}`,
          `Customer Mobile: ${maskPhone(w.consumerPhone) || '—'}`,
          `Duration: ${formatWarrantyDuration(w)} (Expires: ${formatDate(st.endDate)})`,
        ].join('\n')
      : [
          `شهادة ضمان رقمي — ${merchantName}`,
          `رقم الضمان: ${w.id}`,
          `المنتج: ${w.product}`,
          `رقم الفاتورة: ${w.invoice}`,
          `جوال العميل: ${maskPhone(w.consumerPhone) || '—'}`,
          `مدة الضمان: ${formatWarrantyDuration(w)} (ينتهي: ${formatDate(st.endDate)})`,
        ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify(isEn ? 'Digital warranty summary copied' : 'تم نسخ ملخص الضمان الرقمي');
    } catch {
      onNotify(isEn ? 'Could not copy automatically' : 'تعذر النسخ التلقائي', 'error');
    }
  };

  const renderDeliveryBadge = (w: Warranty) => {
    if (w.consumerAcceptanceStatus === 'rejected') {
      return (
        <span
          title={w.consumerRejectionReason}
          className="inline-flex items-center gap-1 rounded-full bg-[#fceeee] px-2 py-0.5 text-[10.5px] font-bold text-[#b42318]"
        >
          <XCircle className="h-3 w-3" />
          <span>{isEn ? 'Rejected by Customer' : 'مرفوض من العميل'}</span>
        </span>
      );
    }
    if (w.consumerAcceptanceStatus === 'accepted') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10.5px] font-bold text-[#0f5132]">
          <CheckCircle2 className="h-3 w-3 text-[#198754]" />
          <span>{isEn ? 'Accepted & Verified' : 'مقبول وموثّق'}</span>
        </span>
      );
    }
    if (w.deliveryStatus === 'pending_claim') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4e6] px-2 py-0.5 text-[10.5px] font-bold text-[#a5560e]">
          <Clock className="h-3 w-3" />
          <span>{isEn ? 'Pending Sign-up' : 'معلّق / بانتظار التسجيل'}</span>
        </span>
      );
    }
    if (w.consumerAcceptanceStatus === 'pending_acceptance') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4e6] px-2 py-0.5 text-[10.5px] font-bold text-[#a5560e]">
          <Clock className="h-3 w-3" />
          <span>{isEn ? 'Pending Acceptance' : 'بانتظار القبول'}</span>
        </span>
      );
    }
    if (w.deliveryStatus === 'claimed_via_qr') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10.5px] font-bold text-[#0f5132]">
          <QrCode className="h-3 w-3 text-[#198754]" />
          <span>{isEn ? 'Claimed via QR' : 'تم الاستلام عبر QR'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10.5px] font-bold text-[#146c43]">
        <CheckCircle2 className="h-3 w-3" />
        <span>{isEn ? 'Delivered' : 'تم التسليم'}</span>
      </span>
    );
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.04fr_0.96fr]">
      {/* Issue & Send Digital Warranty Form */}
      <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
            <AddWarrantyIcon className="h-11 w-11" />
          </span>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">
              {isEn ? 'Issue & Send Warranty' : 'إصدار وإرسال ضمان'}
            </h2>
            <p className="text-[12px] text-[#5d786a]">
              {isEn
                ? 'Step 1: invoice details (all optional). Step 2: send by scanning the customer barcode.'
                : 'الخطوة 1: بيانات الفاتورة (كلها اختيارية). الخطوة 2: أرسل بتصوير باركود العميل.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-bold text-[#b42318]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {correcting && (
          <div className="mb-4 rounded-xl border border-[#e8c38e] bg-[#fffaf2] px-3.5 py-2.5 text-[13px] font-bold text-[#7a4a12]">
            {isEn ? `Correcting rejected warranty ${correcting.invoice} — edit the wrong fields and resend; the previous attempt stays in the log.` : `تصحيح الضمان المرفوض ${correcting.invoice} — عدّل الحقول الخاطئة وأعد الإرسال، وتبقى المحاولة السابقة في السجل.`}
            {correcting.consumerRejectionReason ? <span className="block font-medium">{isEn ? 'Reason: ' : 'السبب: '}{correcting.consumerRejectionReason}</span> : null}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2" aria-label={isEn ? 'Issuance steps' : 'خطوات الإصدار'}>
            <div className={`rounded-xl border px-3 py-2.5 text-center text-[12.5px] font-extrabold ${issueStep === 1 ? 'border-[#198754] bg-[#0f5132] text-white' : 'border-[#cfe6d8] bg-[#e8f5ee] text-[#0f5132]'}`}>1 · {isEn ? 'Invoice details (optional)' : 'بيانات الفاتورة (اختيارية)'}</div>
            <div className={`rounded-xl border px-3 py-2.5 text-center text-[12.5px] font-extrabold ${issueStep === 2 ? 'border-[#198754] bg-[#0f5132] text-white' : 'border-[#cfe6d8] bg-[#f7fbf8] text-[#5d786a]'}`}>2 · {isEn ? 'Send by scanning customer barcode' : 'إرسال بتصوير باركود العميل'}</div>
          </div>
          {issueStep === 1 ? (<>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-product" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Product / Device Name' : 'اسم المنتج / الجهاز'}
              </label>
              <SuggestionField id="issue-product" storeName={merchantName} field="product" value={issueProduct} isEn={isEn} placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR} onChange={setIssueProduct} />
            </div>

            <div>
              <label htmlFor="issue-cat" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {t.scanner.categoryField}
              </label>
              <select
                id="issue-cat"
                value={issueCategory}
                onChange={(e) => setIssueCategory(e.target.value as WarrantyCategory)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategory(cat)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="issue-kind" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Warranty type' : 'نوع الضمان'}
              </label>
              <select
                id="issue-kind"
                value={issueKind}
                onChange={(e) => setIssueKind(e.target.value as 'product' | 'service')}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
              >
                <option value="product">{isEn ? 'Product / device' : 'منتج / جهاز'}</option>
                <option value="service">{isEn ? 'Service (oil change / maintenance)' : 'خدمة (تغيير زيت / صيانة)'}</option>
              </select>
              <p className="mt-1 text-[11.5px] font-medium text-[#5d786a]">
                {isEn
                  ? 'Service warranties do not show the owner-order («first/second owner») badge.'
                  : 'ضمان الخدمة لا يعرض خانة ترتيب المالك («المالك الأول/الثاني»).'}
              </p>
            </div>
          </div>

          {/* Serial Number with live Serial Number Lock check */}
          <div>
            <label htmlFor="issue-serial" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
              {t.warranties.serialLabel}
            </label>
            <div className="flex gap-2">
            <input
              id="issue-serial"
              type="text"
              dir="ltr"
              value={issueSerial}
              onChange={(e) => setIssueSerial(e.target.value)}
              placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR}
              className={`min-h-[44px] w-full rounded-xl border px-3.5 text-start font-mono text-[13.5px] outline-none focus:bg-white ${
                duplicateSerialMatch
                  ? 'border-[#e08b8b] bg-[#fff5f5] text-[#b42318]'
                  : 'border-[#c2dccd] bg-[#f7fbf8] focus:border-[#198754]'
              }`}
            />
            <button type="button" onClick={() => setSerialScannerOpen(true)} className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] px-3 text-[12px] font-bold text-[#0f5132]"><ScanLine className="h-4 w-4" /><span>{isEn ? 'Scan barcode' : 'مسح الباركود'}</span></button>
            </div>
            {duplicateSerialMatch && (
              <p className="mt-1 flex items-center gap-1 text-[11.5px] font-bold text-[#b42318]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{t.antiFraud.duplicateSerialAlert}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-invoice" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {t.warranties.invoiceNo}
              </label>
              <input
                id="issue-invoice"
                type="text"
                dir="ltr"
                value={issueInvoice}
                onChange={(e) => setIssueInvoice(e.target.value)}
                placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="issue-price" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Price (SAR)' : 'السعر (ر.س)'}
              </label>
              <input
                id="issue-price"
                type="number" lang="en"
                min="0"
                step="0.01"
                value={issuePrice}
                onChange={(e) => setIssuePrice(e.target.value)}
                placeholder="2499"
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
          </div>

          {/* Duration with Months / Years switcher */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-duration" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {t.warranties.duration}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="issue-duration"
                  type="number" lang="en"
                  min="1"
                  max={durationUnit === 'years' ? 10 : durationUnit === 'days' ? 3650 : 120}
                  value={durationValue}
                  placeholder={isEn ? 'Optional' : 'اختياري'}
                  onChange={(e) => setDurationValue(e.target.value)}
                  className="min-h-[44px] w-24 rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-center font-mono text-[14px] font-bold outline-none focus:border-[#198754] focus:bg-white"
                />
                <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-[#e8f5ee] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (durationUnit !== 'days') {
                        const cur = Number(durationValue) || 12;
                        setDurationValue(String(durationUnit === 'years' ? Math.max(1, cur * 365) : Math.max(1, cur * 30)));
                        setDurationUnit('days');
                      }
                    }}
                    className={`min-h-[36px] rounded-lg text-[12px] font-bold transition-colors ${
                      durationUnit === 'days' ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#3f5c4d]'
                    }`}
                  >
                    {isEn ? 'Days' : 'أيام'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (durationUnit === 'years') {
                        setDurationValue(String(Math.max(1, (Number(durationValue) || 1) * 12)));
                        setDurationUnit('months');
                      } else if (durationUnit === 'days') {
                        setDurationValue(String(Math.max(1, Math.round((Number(durationValue) || 30) / 30))));
                        setDurationUnit('months');
                      }
                    }}
                    className={`min-h-[36px] rounded-lg text-[12px] font-bold transition-colors ${
                      durationUnit === 'months' ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#3f5c4d]'
                    }`}
                  >
                    {isEn ? 'Months' : 'أشهر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (durationUnit === 'months') {
                        setDurationValue(
                          String(Math.max(1, Math.round((Number(durationValue) || 12) / 12)))
                        );
                        setDurationUnit('years');
                      } else if (durationUnit === 'days') {
                        setDurationValue(String(Math.max(1, Math.round((Number(durationValue) || 365) / 365))));
                        setDurationUnit('years');
                      }
                    }}
                    className={`min-h-[36px] rounded-lg text-[12px] font-bold transition-colors ${
                      durationUnit === 'years' ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#3f5c4d]'
                    }`}
                  >
                    {isEn ? 'Years' : 'سنوات'}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="issue-branch" className="mb-1.5 flex items-center gap-1 text-[13px] font-bold text-[#0f2e20]">
                <MapPin className="h-3.5 w-3.5 text-[#198754]" />
                <span>{t.warranties.branchLabel}</span>
              </label>
              <select
                id="issue-branch"
                value={issueBranch}
                onChange={(e) => setIssueBranch(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              >
                <option value="">{isEn ? 'Default Branch' : 'الفرع الافتراضي'}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name} ({b.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] font-bold text-[#3f5c4d]">{isEn ? 'Quick duration:' : 'مدة سريعة:'}</span>
            {[1, 7, 30].map((d) => (
              <button key={`d${d}`} type="button" onClick={() => { setDurationUnit('days'); setDurationValue(String(d)); }} className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold ${durationUnit === 'days' && Number(durationValue) === d ? 'bg-[#0f5132] text-white' : 'bg-[#edf6f0] text-[#3f5c4d]'}`}>{isEn ? (d === 1 ? '1 day' : `${d} days`) : d === 1 ? 'يوم واحد' : d === 30 ? '30 يوماً' : `${d} أيام`}</button>
            ))}
            {[6, 12, 24, 36].map((m) => (
              <button key={m} type="button" onClick={() => { setDurationUnit('months'); setDurationValue(String(m)); }} className={`min-h-[34px] rounded-lg px-3 text-[12px] font-bold ${durationUnit === 'months' && Number(durationValue) === m ? 'bg-[#0f5132] text-white' : 'bg-[#edf6f0] text-[#3f5c4d]'}`}>{m} {isEn ? 'months' : 'شهراً'}</button>
            ))}
            <label className="ms-auto flex items-center gap-2 text-[12px] font-bold text-[#3f5c4d]">
              <span>{isEn ? 'Purchase date' : 'تاريخ الشراء'}</span>
              <input type="date" lang="en" value={issuePurchase} onChange={(e) => setIssuePurchase(e.target.value)} className="min-h-[38px] rounded-lg border border-[#c2dccd] bg-[#f7fbf8] px-2 font-mono text-[12.5px]" />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-brand" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                {t.scanner.brandField}
              </label>
              <SuggestionField id="issue-brand" storeName={merchantName} field="brand" value={issueBrand} isEn={isEn} placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR} onChange={setIssueBrand} />
            </div>
            <div>
              <label htmlFor="issue-notes" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                {t.warranties.notesLabel}
              </label>
              <input
                id="issue-notes"
                type="text"
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder={isEn ? 'Includes parts & labor' : 'شامل القطع والعمالة'}
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-part" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                {isEn ? 'Part Number' : 'رقم القطعة / الصنف (Part Number)'}
              </label>
              <input id="issue-part" type="text" dir="ltr" value={issuePartNumber} onChange={(e) => setIssuePartNumber(e.target.value)} placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR} className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] outline-none focus:border-[#198754] focus:bg-white" />
            </div>
            <div>
              <label htmlFor="issue-store-phone" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                {isEn ? 'Store contact number' : 'رقم تواصل المتجر'}
              </label>
              <input id="issue-store-phone" type="tel" dir="ltr" inputMode="tel" value={issueStorePhone} onChange={(e) => setIssueStorePhone(e.target.value)} placeholder={isEn ? OPTIONAL_PLACEHOLDER_EN : OPTIONAL_PLACEHOLDER_AR} className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-start font-mono text-[13px] outline-none focus:border-[#198754] focus:bg-white" />
            </div>
          </div>

          <button type="button" disabled={Boolean(duplicateSerialMatch)} onClick={() => { setError(''); setIssueStep(2); }} className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[15px] font-extrabold text-white shadow-sm hover:bg-[#146c43] disabled:cursor-not-allowed disabled:opacity-55">
            <ScanLine className="h-5 w-5" />
            <span>{isEn ? 'Next: send by scanning the customer barcode' : 'التالي: إرسال بتصوير باركود العميل'}</span>
          </button>
          </>) : (<>
          <div className="rounded-2xl border border-[#cfe6d8] bg-[#f7fbf8] p-3.5 text-[13px] text-[#0f2e20]">
            <p className="font-extrabold text-[#0f5132]">{isEn ? 'Invoice ready to send' : 'الفاتورة جاهزة للإرسال'}</p>
            <p className="mt-1">{issueProduct}{issueBrand ? ` · ${issueBrand}` : ''} · {isEn ? 'Invoice' : 'فاتورة'} <span dir="ltr" className="font-mono">{issueInvoice}</span>{issuePrice ? ` · ${issuePrice} ${isEn ? 'SAR' : 'ر.س'}` : ''}</p>
            <p className="mt-1 text-[12px] text-[#5d786a]">{isEn ? 'Options: scan the customer barcode, or after issuing send the accept link by WhatsApp / SMS to the customer number. The invoice reaches them for review with Accept / Reject as in the app.' : 'الخيارات: تصوير باركود العميل، أو بعد الإصدار إرسال رابط القبول واتساب / رسالة جوال SMS برقم العميل. وتصل الفاتورة للعميل للمراجعة مع قبول / رفض بنفس فكرة التطبيق.'}</p>
          </div>
          {/* Quick 2-tab Delivery Method Switcher */}
          <div className="rounded-2xl border border-[#dcebe2] bg-[#f7fbf8] p-3">
            <span className="mb-2 block text-[12px] font-bold text-[#0f5132]">
              {isEn ? 'Send by scanning the customer barcode' : 'إرسال بتصوير باركود العميل'}
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#e8f5ee] p-1">
              <button
                type="button"
                onClick={() => setDeliveryMode('phone')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] font-bold transition-all ${
                  deliveryMode === 'phone'
                    ? 'bg-white text-[#0f5132] shadow-xs'
                    : 'text-[#3f5c4d] hover:text-[#0f5132]'
                }`}
              >
                <Phone className="h-3.5 w-3.5 text-[#198754]" />
                <span>{isEn ? 'Or enter mobile manually' : 'أو إدخال الرقم يدوياً'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode('qr');
                  setCustomerScannerOpen(true);
                }}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] font-bold transition-all ${
                  deliveryMode === 'qr'
                    ? 'bg-[#0f5132] text-white shadow-xs'
                    : 'text-[#3f5c4d] hover:text-[#0f5132]'
                }`}
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>{isEn ? 'Scan customer barcode' : 'تصوير باركود العميل'}</span>
              </button>
            </div>

            {deliveryMode === 'phone' ? (
              <div className="mt-3">
                <label
                  htmlFor="issue-phone"
                  className="mb-1 block text-[11.5px] font-bold text-[#3f5c4d]"
                >
                  {isEn ? 'Consumer Mobile Number (05XXXXXXXX)' : 'رقم جوال المستهلك (05XXXXXXXX)'}
                </label>
                <input
                  id="issue-phone"
                  type="tel"
                  dir="ltr"
                  value={issuePhone}
                  onChange={(e) => {
                    setIssuePhone(e.target.value);
                    setScannedCustomer(null);
                  }}
                  placeholder="05XXXXXXXX"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-white px-3.5 text-start font-mono text-[14px] outline-none focus:border-[#198754] focus:ring-2 focus:ring-[#198754]/20"
                />
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c2dccd] bg-white p-3">
                {scannedCustomer ? (
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e8f5ee] text-[#198754]">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[12.5px] font-extrabold text-[#0f5132]">
                        {scannedCustomer.name || (isEn ? 'Verified Consumer' : 'عميل موثق')}
                      </p>
                      <p className="font-mono text-[12px] text-[#3f5c4d]" dir="ltr">
                        {scannedCustomer.phone}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] font-medium text-[#5d786a]">
                    {isEn
                      ? 'Tap below to open camera and capture customer ID.'
                      : 'اضغط لفتح الكاميرا والتقاط معرّف المستهلك تلقائياً.'}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setCustomerScannerOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#198754] px-3 text-[12px] font-bold text-white hover:bg-[#146c43]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>{scannedCustomer ? (isEn ? 'Rescan' : 'إعادة المسح') : isEn ? 'Scan Now' : 'فتح الكاميرا'}</span>
                </button>
              </div>
            )}
          </div>

          <button type="button" onClick={() => setIssueStep(1)} className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#b7dcc6] bg-white px-4 text-[13.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]">{isEn ? 'Back to edit the invoice' : 'رجوع لتعديل الفاتورة'}</button>
          <button
            type="submit"
            disabled={Boolean(duplicateSerialMatch)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#146c43] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <PlusCircle className="h-5 w-5" />
            <span>{correcting ? (isEn ? 'Correct & Resend' : 'تصحيح وإعادة إرسال') : (isEn ? 'Send the invoice to the customer' : 'إرسال الفاتورة للعميل')}</span>
          </button>
          </>)}
        </form>
      </section>

      {/* Issued Warranties Directory */}
      <section className="dhamani-card flex flex-col border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
              <MyWarrantiesIcon className="h-11 w-11" />
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-[#0f5132]">
                {isEn ? 'Issued Warranties Log' : 'سجل الضمانات الصادرة'}
              </h2>
              <p className="text-[12px] text-[#5d786a]">
                {isEn
                  ? `${warranties.length} issued records`
                  : `${warranties.length} ضمان مسجّل`}
              </p>
            </div>
          </div>
          {warranties.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              <Download className="h-3.5 w-3.5 text-[#198754]" />
              <span>{t.warranties.exportCSV}</span>
            </button>
          )}
        </div>

        {warranties.length > 0 && (
          <div className="mb-3.5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search product, invoice, serial, or mobile...'
                    : 'ابحث بالمنتج، الفاتورة، التسلسلي، أو جوال العميل...'
                }
                className="min-h-[42px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] ps-9 pe-3 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: isEn ? 'All' : 'الكل' },
                { id: 'active' as const, label: t.warrantyStatus.active },
                { id: 'warning' as const, label: t.warrantyStatus.warning },
                { id: 'expired' as const, label: t.warrantyStatus.expired },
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
            <MyWarrantiesIcon className="mb-2.5 h-14 w-14" />
            <p className="text-[14px] font-bold text-[#0f5132]">
              {warranties.length === 0
                ? isEn
                  ? 'No warranties issued yet'
                  : 'لم تصدر أي ضمانات بعد'
                : t.warranties.noResults}
            </p>
            <p className="mt-1 text-[12px] text-[#5d786a]">
              {isEn
                ? 'Use the form to issue a digital warranty and send it directly to the customer.'
                : 'استخدم النموذج المقابل لإصدار أول ضمان رقمي، ثم أرسل رابط القبول للعميل.'}
            </p>
          </div>
        ) : (
          <div className="max-h-[580px] space-y-3 overflow-y-auto pe-1">
            {filtered.map((w) => {
              const st = getWarrantyStatus(w, settings.autoNotifyExpiringDays || 30);
              return (
                <article
                  key={w.id}
                  className="rounded-2xl border border-[#dcebe2] border-s-4 border-s-[#198754] bg-[#fbfefd] p-3.5 transition-shadow hover:shadow-sm"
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
                        {formatWarrantyStatus(st.key)} · {formatWarrantyDuration(w)}
                      </span>
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {renderDeliveryBadge(w)}
                    {w.serialNumber && (
                      <span className="rounded bg-[#edf6f0] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#3f5c4d]" dir="ltr">
                        SN: {w.serialNumber}
                      </span>
                    )}
                  </div>

                  {w.consumerAcceptanceStatus === 'rejected' && w.consumerRejectionReason && (
                    <div className="mt-2 rounded-lg border border-[#f5c2c7] bg-[#fff5f5] px-2.5 py-1.5 text-[11px] font-bold text-[#b42318]">
                      {isEn ? 'Rejection reason: ' : 'سبب رفض العميل: '}
                      <span className="font-medium text-[#7a2323]">
                        {w.consumerRejectionReason}
                      </span>
                    </div>
                  )}

                  <div className="mt-2.5 grid grid-cols-1 gap-1 text-[12px] text-[#5d786a] sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#198754]" />
                      <span className="font-mono font-semibold text-[#0f2e20]" dir="ltr">
                        {maskPhone(w.consumerPhone) || '—'}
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
                      <span>{formatDate(w.purchase)} • {formatTransferDateTime(w.consumerDecisionAt || w.createdAt, isEn ? 'en' : 'ar')}</span>
                    </div>
                    {w.price && (
                      <div className="font-extrabold text-[#0f5132]">{formatSAR(w.price)}</div>
                    )}
                  </div>

                  {/* Invoice Lifecycle Status Manager (Valid / Replaced / Refunded) */}
                  <div className="mt-3 rounded-xl border border-[#dcebe2] bg-white p-2.5">
                    <span className="mb-1.5 block text-[11px] font-bold text-[#3f5c4d]">
                      {t.merchant.lifecycleLabel}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(['valid', 'replaced', 'refunded'] as InvoiceLifecycleStatus[]).map((life) => {
                        const current = (w.invoiceStatus || 'valid') === life;
                        const activeColor =
                          life === 'valid'
                            ? 'bg-[#198754] text-white'
                            : life === 'replaced'
                              ? 'bg-[#e88b32] text-white'
                              : 'bg-[#c84b4b] text-white';
                        return (
                          <button
                            key={life}
                            type="button"
                            onClick={() => onUpdateInvoiceStatus(w.id, life)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                              current
                                ? activeColor
                                : 'border border-[#dcebe2] bg-[#f7fbf8] text-[#3f5c4d] hover:bg-[#e8f5ee]'
                            }`}
                          >
                            {formatInvoiceStatus(life)}
                          </button>
                        );
                      })}
                    </div>
                    {(w.invoiceStatus === 'replaced' || w.invoiceStatus === 'refunded') && (
                      <p className="mt-1.5 text-[10.5px] font-bold text-[#c84b4b]">
                        {t.merchant.alreadyClosedWarning.replace(
                          '{status}',
                          formatInvoiceStatus(w.invoiceStatus)
                        )}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-[#e8f2ec] pt-2.5">
                    {w.consumerAcceptanceStatus === 'rejected' && (
                      <button type="button" onClick={() => { setIssueStep(1); setCorrecting(w); setIssuePhone(w.consumerPhone || ''); setIssueProduct(w.product); setIssueBrand(w.brand || ''); setIssueInvoice(w.invoice); setIssueSerial(w.serialNumber || ''); setIssuePrice(w.price || ''); setIssueCategory(w.category); setIssueKind(w.warrantyKind === 'service' ? 'service' : 'product'); setIssueBranch(w.branch || ''); setIssueNotes(w.notes || ''); setIssuePurchase(w.purchase); setDurationUnit(w.warrantyDays ? 'days' : 'months'); setDurationValue(String(w.warrantyDays || w.months)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[#a5560e] px-3 text-[12.5px] font-extrabold text-white min-[431px]:w-auto">
                        {isEn ? 'Correct & Resend' : 'تصحيح وإعادة إرسال'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={whatsAppSendingId !== null}
                      onClick={() => handleSendWhatsApp(w)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#128c4a] px-3 text-[12.5px] font-extrabold text-white shadow-sm transition hover:bg-[#0e7a3f] disabled:cursor-wait disabled:opacity-60 min-[431px]:w-auto"
                    >
                      <WhatsAppIcon className="h-6 w-6 shrink-0" />
                      <span>{isEn ? 'Send warranty via WhatsApp' : 'إرسال الضمان عبر واتساب'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenExistingBackupQR(w)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#b7dcc6] bg-[#e8f5ee] px-2.5 text-[11.5px] font-bold text-[#0f5132] hover:bg-[#d7eee1]"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{isEn ? 'Pickup QR' : 'باركود الاستلام'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopySummary(w)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#dcebe2] bg-white px-2.5 text-[11.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                    >
                      <Copy className="h-3 w-3 text-[#198754]" />
                      <span>{t.nav.copy}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWarranty(w)}
                      aria-label={t.nav.delete}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-bold text-[#c84b4b] hover:bg-[#fceeee]"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{t.nav.delete}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <CustomerQRScannerModal
        isOpen={serialScannerOpen}
        onDetected={() => undefined}
        serialMode
        onRawValue={(value) => { setIssueSerial(value); onNotify(isEn ? 'Serial number read successfully' : 'تمت قراءة الرقم التسلسلي بنجاح'); }}
        onClose={() => setSerialScannerOpen(false)}
        title={isEn ? 'Scan serial / IMEI barcode' : 'مسح باركود الرقم التسلسلي / IMEI'}
        subtitle={isEn ? 'Point the camera at the device or box barcode' : 'وجّه الكاميرا لباركود الجهاز أو الكرتون'}
      />
      <CustomerQRScannerModal
        isOpen={customerScannerOpen}
        onDetected={handleCustomerQRDetected}
        onClose={() => setCustomerScannerOpen(false)}
      />

      <IssuedWarrantyQRModal
        isOpen={backupModalState.open}
        warranty={backupModalState.warranty}
        backupQRString={backupModalState.qrString}
        onSwitchToConsumer={onSwitchToConsumer}
        onClose={() => setBackupModalState({ open: false, warranty: null, qrString: '' })}
        onNotify={(m) => onNotify(m)}
      />
    </div>
  );
}
