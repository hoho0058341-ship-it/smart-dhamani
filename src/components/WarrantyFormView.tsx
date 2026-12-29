import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import { AlertTriangle, Calendar, ChevronDown, FileText, Trash2, Upload } from 'lucide-react';
import type {
  ReceiptAttachment,
  SecurityAlertEvent,
  Warranty,
  WarrantyCategory,
  WarrantyFormErrors,
  WarrantyFormValues,
} from '../types/warranty';
import {
  WARRANTY_CATEGORIES,
  addMonthsClamped,
  formatFileSize,
  validateWarrantyForm,
} from '../utils/warrantyLogic';
import { compressImageFile, readFileAsDataUrl, validateReceiptFile } from '../utils/receiptDb';
import { findDuplicateInvoice, findDuplicateSerial } from '../utils/zatcaDecoder';
import { useLanguage } from '../i18n';

interface WarrantyFormViewProps {
  initialValues: WarrantyFormValues;
  isEditing: boolean;
  /** Verified/transferred warranty: core invoice data is read-only. */
  locked?: boolean;
  editingWarrantyId?: string;
  existingWarranties: Warranty[];
  onLogSecurityAlert: (alert: Omit<SecurityAlertEvent, 'id' | 'createdAt'>) => void;
  onSubmit: (values: WarrantyFormValues) => void;
  onCancel: () => void;
}

const MONTH_PRESETS = [6, 12, 24, 36, 60];
const DAY_PRESETS = [1, 7, 14, 30, 90];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function WarrantyFormView({
  initialValues,
  isEditing,
  locked = false,
  editingWarrantyId,
  existingWarranties,
  onLogSecurityAlert,
  onSubmit,
  onCancel,
}: WarrantyFormViewProps) {
  const { t, lang, formatDate, formatDuration, formatWarrantyDuration, formatCategory } = useLanguage();
  const [values, setValues] = useState<WarrantyFormValues>(initialValues);
  const [errors, setErrors] = useState<WarrantyFormErrors>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setValues(initialValues);
    setErrors({});
    setUploadError(null);
  }, [initialValues]);

  const duplicateSerialMatch = useMemo(
    () => findDuplicateSerial(existingWarranties, values.serialNumber, editingWarrantyId),
    [existingWarranties, values.serialNumber, editingWarrantyId]
  );

  const duplicateInvoiceMatch = useMemo(
    () =>
      findDuplicateInvoice(
        existingWarranties,
        {
          vatNumber: values.vatNumber,
          store: values.store,
          invoice: values.invoice,
          purchase: values.purchase,
        },
        editingWarrantyId
      ),
    [existingWarranties, values.vatNumber, values.store, values.invoice, values.purchase, editingWarrantyId]
  );

  const LOCKED_FIELDS: Array<keyof WarrantyFormValues> = [
    'product', 'brand', 'store', 'branch', 'category', 'invoice', 'vatNumber',
    'serialNumber', 'storePhone', 'purchase', 'months', 'durationUnit', 'days', 'price', 'receipt', 'receiptMeta',
  ];
  const setField = <K extends keyof WarrantyFormValues>(
    field: K,
    value: WarrantyFormValues[K]
  ) => {
    if (locked && LOCKED_FIELDS.includes(field)) return;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const processFile = async (file: File) => {
    setUploadError(null);
    const kind = await validateReceiptFile(file);
    const isImage = kind === 'image';
    if (!kind) {
      setUploadError(
        lang === 'ar'
          ? 'يرجى رفع صورة (PNG أو JPG أو WebP) أو ملف PDF فقط.'
          : 'Please upload PNG/JPG/WebP or PDF only.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        lang === 'ar'
          ? 'حجم الملف يتجاوز الحد المسموح به (15 ميجابايت).'
          : 'File exceeds the 15 MB limit.'
      );
      return;
    }

    try {
      const dataUrl = isImage ? await compressImageFile(file) : await readFileAsDataUrl(file);
      const attachment: ReceiptAttachment = {
        name: file.name,
        mimeType: isImage ? 'image/jpeg' : 'application/pdf',
        sizeBytes: file.size,
        dataUrl,
      };
      setField('receipt', attachment);
      setField('receiptMeta', {
        name: attachment.name,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
      });
    } catch {
      setUploadError(lang === 'ar' ? 'تعذرت قراءة الملف.' : 'Failed to read file.');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validateWarrantyForm(values);

    if (duplicateSerialMatch) {
      validationErrors.serialNumber = t.antiFraud.duplicateSerialAlert;
      onLogSecurityAlert({
        kind: 'duplicate_serial',
        store: values.store,
        invoice: values.invoice,
        serialNumber: values.serialNumber,
        message: t.antiFraud.duplicateSerialAlert,
      });
    }

    if (duplicateInvoiceMatch) {
      validationErrors.invoice = t.antiFraud.duplicateInvoiceAlert;
      onLogSecurityAlert({
        kind: 'duplicate_invoice',
        store: values.store,
        invoice: values.invoice,
        vatNumber: values.vatNumber,
        message: t.antiFraud.duplicateInvoiceAlert,
      });
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit(values);
  };

  const numericMonths = Number(values.months);
  const numericDays = Number(values.days);
  const isDays = values.durationUnit === 'days';
  const hasPreviewExpiry =
    /^\d{4}-\d{2}-\d{2}$/.test(values.purchase) &&
    (isDays
      ? Number.isInteger(numericDays) && numericDays >= 1 && numericDays <= 3650
      : Number.isInteger(numericMonths) && numericMonths >= 1 && numericMonths <= 240);
  const previewExpiryDate = hasPreviewExpiry
    ? isDays
      ? new Date(new Date(`${values.purchase}T00:00:00Z`).getTime() + numericDays * 86_400_000)
      : addMonthsClamped(values.purchase, numericMonths)
    : null;

  const inputBase =
    'min-h-[44px] w-full rounded-xl border bg-[#f7fbf8] px-3 py-2 text-[14px] text-[#0f2e20] placeholder:text-[#5d786a] transition-colors focus:bg-white';

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
        <div className="mb-5 border-b border-[#e8f2ec] pb-4">
          <h2 className="text-[17px] font-bold text-[#0f5132]">
            {isEditing ? t.warranties.editTitle : t.warranties.addTitle}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#5d786a]">
            {t.antiFraud.serialLockHint}
          </p>
        </div>

        {locked && (
          <div className="mb-4 rounded-xl border border-[#b7dcc6] bg-[#e8f5ee] p-3 text-[12.5px] font-bold leading-relaxed text-[#0f5132]">
            {lang === 'ar'
              ? 'ضمان موثّق/منقول: شروط وملاحظات التاجر الأصلية للقراءة فقط ولا تُعدَّل. يمكنك تحديث ملاحظتك الشخصية وسجل الصيانة فقط، ويُسجَّل التغيير في سجل التدقيق.'
              : 'Verified/transferred warranty: merchant terms/notes are read-only. Only your personal note and the service log can change, and changes are audit-logged.'}
          </div>
        )}

        {(duplicateSerialMatch || duplicateInvoiceMatch) && (
          <div className="mb-4 space-y-2">
            {duplicateSerialMatch && (
              <div className="flex items-start gap-2 rounded-xl border border-[#f5c2c7] bg-[#fceeee] p-3 text-[12.5px] font-bold text-[#c84b4b]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t.antiFraud.duplicateSerialAlert} ({duplicateSerialMatch.product})
                </span>
              </div>
            )}
            {duplicateInvoiceMatch && (
              <div className="flex items-start gap-2 rounded-xl border border-[#f5c2c7] bg-[#fceeee] p-3 text-[12.5px] font-bold text-[#c84b4b]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t.antiFraud.duplicateInvoiceAlert} ({duplicateInvoiceMatch.product})
                </span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="productName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.scanner.productField} *
            </label>
            <input
              id="productName"
              disabled={locked}
              type="text"
              value={values.product}
              onChange={(e) => setField('product', e.target.value)}
              aria-invalid={Boolean(errors.product)}
              className={`${inputBase} ${errors.product ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.product && <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.product}</p>}
          </div>

          <div>
            <label htmlFor="productBrand" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.scanner.brandField} *
            </label>
            <input
              id="productBrand"
              disabled={locked}
              type="text"
              value={values.brand}
              onChange={(e) => setField('brand', e.target.value)}
              aria-invalid={Boolean(errors.brand)}
              className={`${inputBase} ${errors.brand ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.brand && <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.brand}</p>}
          </div>

          <div>
            <label htmlFor="storeName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.scanner.storeField} *
            </label>
            <input
              id="storeName"
              disabled={locked}
              type="text"
              value={values.store}
              onChange={(e) => setField('store', e.target.value)}
              aria-invalid={Boolean(errors.store)}
              className={`${inputBase} ${errors.store ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.store && <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.store}</p>}
          </div>

          <div>
            <label htmlFor="storeBranch" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.branchLabel}
            </label>
            <input
              id="storeBranch"
              disabled={locked}
              type="text"
              value={values.branch}
              onChange={(e) => setField('branch', e.target.value)}
              className={`${inputBase} border-[#dcebe2] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="category" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.scanner.categoryField}
            </label>
            <div className="relative">
              <select
                id="category"
              disabled={locked}
                value={values.category}
                onChange={(e) => setField('category', e.target.value as WarrantyCategory)}
                className={`${inputBase} appearance-none border-[#dcebe2] px-3 pe-9 focus:border-[#198754]`}
              >
                {WARRANTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategory(cat)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 end-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            </div>
          </div>

          <div>
            <label htmlFor="invoiceNumber" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.invoiceNo}
            </label>
            <input
              id="invoiceNumber"
              disabled={locked}
              type="text"
              dir="ltr"
              value={values.invoice}
              onChange={(e) => setField('invoice', e.target.value)}
              placeholder="INV-2026-1042"
              className={`${inputBase} text-start font-mono text-[13px] ${
                errors.invoice || duplicateInvoiceMatch
                  ? 'border-[#c84b4b]'
                  : 'border-[#dcebe2] focus:border-[#198754]'
              }`}
            />
            {errors.invoice && <p className="mt-1 text-[12px] font-bold text-[#c84b4b]">{errors.invoice}</p>}
          </div>

          <div>
            <label htmlFor="vatNumber" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.vatLabel}
            </label>
            <input
              id="vatNumber"
              disabled={locked}
              type="text"
              dir="ltr"
              value={values.vatNumber || ''}
              onChange={(e) => setField('vatNumber', e.target.value)}
              placeholder="3xxxxxxxxxxxxxx"
              className={`${inputBase} border-[#dcebe2] text-start font-mono text-[13px] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="serialNumber" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.serialLabel}
            </label>
            <input
              id="serialNumber"
              disabled={locked}
              type="text"
              dir="ltr"
              value={values.serialNumber}
              onChange={(e) => setField('serialNumber', e.target.value)}
              placeholder="SN / IMEI"
              className={`${inputBase} text-start font-mono text-[13px] ${
                errors.serialNumber || duplicateSerialMatch
                  ? 'border-[#c84b4b]'
                  : 'border-[#dcebe2] focus:border-[#198754]'
              }`}
            />
            {errors.serialNumber && (
              <p className="mt-1 text-[12px] font-bold text-[#c84b4b]">{errors.serialNumber}</p>
            )}
          </div>

          <div>
            <label htmlFor="storePhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.storePhoneLabel}
            </label>
            <input
              id="storePhone"
              disabled={locked}
              type="tel"
              dir="ltr"
              value={values.storePhone}
              onChange={(e) => setField('storePhone', e.target.value)}
              placeholder="9200XXXXX"
              className={`${inputBase} border-[#dcebe2] text-start font-mono text-[13px] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="purchaseDate" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.purchaseDate} *
            </label>
            <input
              id="purchaseDate"
              disabled={locked}
              type="date" lang="en"
              value={values.purchase}
              onChange={(e) => setField('purchase', e.target.value)}
              className={`${inputBase} tabular-nums ${errors.purchase ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
          </div>

          <div>
            <label htmlFor="warrantyMonths" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.warranties.duration} *
            </label>
            <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#e8f5ee] p-1">
              <button type="button" disabled={locked} onClick={() => setField('durationUnit', 'days')} className={`min-h-[36px] rounded-lg text-[12px] font-bold ${isDays ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#3f5c4d]'}`}>{lang === 'ar' ? 'بالأيام' : 'Days'}</button>
              <button type="button" disabled={locked} onClick={() => setField('durationUnit', 'months')} className={`min-h-[36px] rounded-lg text-[12px] font-bold ${!isDays ? 'bg-white text-[#0f5132] shadow-xs' : 'text-[#3f5c4d]'}`}>{lang === 'ar' ? 'بالأشهر' : 'Months'}</button>
            </div>
            {isDays ? (
              <>
                <input id="warrantyMonths" disabled={locked} type="number" lang="en" min={1} max={3650} value={values.days ?? ''} onChange={(e) => setField('days', e.target.value)} className={`${inputBase} tabular-nums ${errors.days ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`} />
                {errors.days ? <p className="mt-1 text-[11.5px] font-semibold text-[#c84b4b]">{errors.days}</p> : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DAY_PRESETS.map((preset) => (
                    <button key={preset} type="button" disabled={locked} onClick={() => setField('days', String(preset))} className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums ${Number(values.days) === preset ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]' : 'border-[#dcebe2] bg-white text-[#5d786a] hover:border-[#b7d6c4]'}`}>
                      {lang === 'ar' ? (preset === 1 ? 'يوم واحد' : preset === 30 ? '30 يوماً' : `${preset} أيام`) : preset === 1 ? '1 day' : `${preset} days`}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <input id="warrantyMonths" disabled={locked} type="number" lang="en" min={1} max={240} value={values.months} onChange={(e) => setField('months', e.target.value)} className={`${inputBase} tabular-nums ${errors.months ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MONTH_PRESETS.map((preset) => (
                    <button key={preset} type="button" disabled={locked} onClick={() => setField('months', String(preset))} className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums ${Number(values.months) === preset ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]' : 'border-[#dcebe2] bg-white text-[#5d786a] hover:border-[#b7d6c4]'}`}>
                      {lang === 'ar' ? (preset === 6 ? '6 أشهر' : `${preset} شهراً`) : `${preset} mo`}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div>
            <label htmlFor="purchasePrice" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {t.scanner.priceField}
            </label>
            <input
              id="purchasePrice"
              disabled={locked}
              type="number" lang="en"
              min={0}
              step="0.01"
              value={values.price}
              onChange={(e) => setField('price', e.target.value)}
              placeholder="0.00"
              className={`${inputBase} tabular-nums border-[#dcebe2] focus:border-[#198754]`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 py-3">
              <span className="text-[13px] font-semibold text-[#0f5132]">
                {t.scanner.returnReminder}
              </span>
              <input
                type="checkbox"
                checked={values.returnReminderEnabled}
                onChange={(e) => setField('returnReminderEnabled', e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#198754]"
              />
            </label>
          </div>

          {locked && (values.merchantTerms || values.merchantNotes) && (
            <div className="rounded-xl border border-[#dcebe2] bg-white p-3.5 sm:col-span-2">
              <p className="text-[12px] font-extrabold text-[#0f5132]">
                {lang === 'ar' ? 'شروط وملاحظات التاجر الأصلية (للقراءة فقط)' : 'Original merchant terms/notes (read-only)'}
              </p>
              {values.merchantTerms && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#0f2e20]">{values.merchantTerms}</p>
              )}
              {values.merchantNotes && (
                <p className="mt-1 text-[13px] leading-relaxed text-[#3f5c4d]">{values.merchantNotes}</p>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label htmlFor="notes" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              {locked
                ? lang === 'ar' ? 'ملاحظة شخصية للمستهلك' : 'Consumer personal note'
                : t.warranties.notesLabel}
            </label>
            <textarea
              id="notes"
              rows={3}
              value={locked ? values.consumerNote ?? '' : values.notes}
              onChange={(e) =>
                locked
                  ? setField('consumerNote', e.target.value)
                  : setField('notes', e.target.value)
              }
              className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#e8f2ec] pt-5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-5 text-[13px] font-semibold text-[#3f5c4d] hover:bg-[#f4faf6]"
          >
            {t.nav.cancel}
          </button>
          <button
            type="submit"
            disabled={Boolean(duplicateSerialMatch || duplicateInvoiceMatch)}
            className="min-h-[44px] rounded-xl bg-[#198754] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#146c43] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isEditing ? t.warranties.saveChanges : t.warranties.saveWarranty}
          </button>
        </div>
      </div>

      {/* Receipt Upload + Expiry Preview */}
      <div className="flex flex-col gap-5 lg:col-span-4">
        <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-[14px] font-bold text-[#0f5132]">{t.warranties.receiptLabel}</h3>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              dragActive ? 'border-[#198754] bg-[#e8f5ee]' : 'border-[#b7d6c4] bg-[#f7fbf8]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            {values.receipt ? (
              <div className="space-y-3">
                {values.receipt.mimeType.startsWith('image/') ? (
                  <img
                    src={values.receipt.dataUrl}
                    alt={values.receipt.name}
                    className="mx-auto max-h-[210px] w-full rounded-lg border border-[#dcebe2] bg-white object-contain"
                  />
                ) : (
                  <div className="mx-auto flex flex-col items-center gap-2 rounded-lg border border-[#dcebe2] bg-white p-6">
                    <FileText className="h-9 w-9 text-[#198754]" />
                    <span className="max-w-full truncate text-[12px] font-semibold text-[#0f5132]">
                      {values.receipt.name}
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-[#5d786a]">
                  <span className="block truncate font-semibold text-[#0f2e20]">{values.receipt.name}</span>
                  <span className="tabular-nums">{formatFileSize(values.receipt.sizeBytes)}</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] rounded-lg border border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    {t.warranties.uploadReceipt}
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      setField('receipt', undefined);
                      setField('receiptMeta', undefined);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#f5d0d0] bg-white px-3 text-[12px] font-semibold text-[#c84b4b] hover:bg-[#fceeee]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.warranties.removeReceipt}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-5">
                <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-[#e8f5ee] text-[#198754]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-[13px] font-bold text-[#0f5132]">PNG / JPG / PDF</p>
                <button
                  type="button"
                  disabled={locked}
                    onClick={() => fileInputRef.current?.click()}
                  className="mt-4 min-h-[44px] rounded-xl border border-[#b7d6c4] bg-white px-4 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                >
                  {t.warranties.uploadReceipt}
                </button>
              </div>
            )}
          </div>
          {uploadError && <p className="mt-2.5 text-[12px] font-medium text-[#c84b4b]">{uploadError}</p>}
        </div>

        <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[#0f5132]">
            <Calendar className="h-4 w-4 text-[#198754]" />
            <span>{t.warranties.duration}</span>
          </div>
          {previewExpiryDate ? (
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-[#5d786a]">{t.warranties.purchaseDate}</dt>
                <dd className="font-semibold tabular-nums text-[#0f2e20]">
                  {formatDate(values.purchase)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#5d786a]">{t.warranties.duration}</dt>
                <dd className="font-semibold text-[#0f2e20]">{formatWarrantyDuration({ months: numericMonths, warrantyDays: isDays ? numericDays : undefined })}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#e8f2ec] pt-2.5">
                <dt className="font-semibold text-[#0f5132]">{t.warranties.expiryDate}</dt>
                <dd className="font-bold tabular-nums text-[#198754]">
                  {formatDate(previewExpiryDate)}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </div>
    </form>
  );
}
