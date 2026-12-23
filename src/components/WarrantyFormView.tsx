import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import { Calendar, ChevronDown, FileText, Trash2, Upload } from 'lucide-react';
import type {
  ReceiptAttachment,
  WarrantyCategory,
  WarrantyFormErrors,
  WarrantyFormValues,
} from '../types/warranty';
import {
  WARRANTY_CATEGORIES,
  addMonthsClamped,
  formatArabicDate,
  formatDurationArabic,
  formatFileSize,
  validateWarrantyForm,
} from '../utils/warrantyLogic';
import { compressImageFile, readFileAsDataUrl } from '../utils/receiptDb';

interface WarrantyFormViewProps {
  initialValues: WarrantyFormValues;
  isEditing: boolean;
  onSubmit: (values: WarrantyFormValues) => void;
  onCancel: () => void;
}

const MONTH_PRESETS = [6, 12, 24, 36, 60];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB stored cleanly in IndexedDB

export function WarrantyFormView({
  initialValues,
  isEditing,
  onSubmit,
  onCancel,
}: WarrantyFormViewProps) {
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

  const setField = <K extends keyof WarrantyFormValues>(
    field: K,
    value: WarrantyFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const processFile = async (file: File) => {
    setUploadError(null);
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isImage && !isPdf) {
      setUploadError('يرجى رفع صورة (PNG أو JPG أو WebP) أو ملف PDF فقط.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('حجم الملف يتجاوز الحد المسموح به (15 ميجابايت).');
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
      setUploadError('تعذرت قراءة الملف. يرجى المحاولة مرة أخرى.');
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
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    onSubmit(values);
  };

  const numericMonths = Number(values.months);
  const hasPreviewExpiry =
    /^\d{4}-\d{2}-\d{2}$/.test(values.purchase) &&
    Number.isInteger(numericMonths) &&
    numericMonths >= 1 &&
    numericMonths <= 240;
  const previewExpiryDate = hasPreviewExpiry
    ? addMonthsClamped(values.purchase, numericMonths)
    : null;

  const inputBase =
    'min-h-[44px] w-full rounded-xl border bg-[#f7fbf8] px-3 py-2 text-[14px] text-[#0f2e20] placeholder:text-[#5d786a] transition-colors focus:bg-white';

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
        <div className="mb-5 border-b border-[#e8f2ec] pb-4">
          <h2 className="text-[17px] font-bold text-[#0f5132]">
            {isEditing ? 'تحديث بيانات الضمان' : 'بيانات المنتج والفاتورة'}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#5d786a]">
            الحقول المعلّمة بعلامة * مطلوبة لحساب موعد انتهاء الضمان وتفعيل التنبيهات التلقائية.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="productName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              اسم المنتج *
            </label>
            <input
              id="productName"
              type="text"
              value={values.product}
              onChange={(e) => setField('product', e.target.value)}
              placeholder="مثال: هاتف آيفون 16 برو"
              aria-invalid={Boolean(errors.product)}
              className={`${inputBase} ${errors.product ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.product && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.product}</p>
            )}
          </div>

          <div>
            <label htmlFor="productBrand" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              العلامة التجارية *
            </label>
            <input
              id="productBrand"
              type="text"
              value={values.brand}
              onChange={(e) => setField('brand', e.target.value)}
              placeholder="مثال: Apple / Samsung"
              aria-invalid={Boolean(errors.brand)}
              className={`${inputBase} ${errors.brand ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.brand && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.brand}</p>
            )}
          </div>

          <div>
            <label htmlFor="storeName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              اسم المتجر أو الوكيل *
            </label>
            <input
              id="storeName"
              type="text"
              value={values.store}
              onChange={(e) => setField('store', e.target.value)}
              placeholder="مثال: جرير، اكسترا، نون"
              aria-invalid={Boolean(errors.store)}
              className={`${inputBase} ${errors.store ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.store && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.store}</p>
            )}
          </div>

          <div>
            <label htmlFor="storeBranch" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              الفرع (اختياري)
            </label>
            <input
              id="storeBranch"
              type="text"
              value={values.branch}
              onChange={(e) => setField('branch', e.target.value)}
              placeholder="مثال: فرع طريق الملك فهد"
              className={`${inputBase} border-[#dcebe2] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="category" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              تصنيف المنتج
            </label>
            <div className="relative">
              <select
                id="category"
                value={values.category}
                onChange={(e) => setField('category', e.target.value as WarrantyCategory)}
                className={`${inputBase} appearance-none border-[#dcebe2] pl-9 pr-3 focus:border-[#198754]`}
              >
                {WARRANTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5d786a]" />
            </div>
          </div>

          <div>
            <label htmlFor="invoiceNumber" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              رقم الفاتورة
            </label>
            <input
              id="invoiceNumber"
              type="text"
              dir="ltr"
              value={values.invoice}
              onChange={(e) => setField('invoice', e.target.value)}
              placeholder="INV-2026-1042"
              className={`${inputBase} border-[#dcebe2] text-right font-mono text-[13px] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="serialNumber" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              الرقم التسلسلي (Serial / IMEI) — اختياري
            </label>
            <input
              id="serialNumber"
              type="text"
              dir="ltr"
              value={values.serialNumber}
              onChange={(e) => setField('serialNumber', e.target.value)}
              placeholder="SN-XXXXXX"
              className={`${inputBase} border-[#dcebe2] text-right font-mono text-[13px] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="storePhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              رقم خدمة العملاء / المتجر
            </label>
            <input
              id="storePhone"
              type="tel"
              dir="ltr"
              value={values.storePhone}
              onChange={(e) => setField('storePhone', e.target.value)}
              placeholder="9200XXXXX"
              className={`${inputBase} border-[#dcebe2] text-right font-mono text-[13px] focus:border-[#198754]`}
            />
          </div>

          <div>
            <label htmlFor="purchaseDate" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              تاريخ الشراء *
            </label>
            <input
              id="purchaseDate"
              type="date"
              value={values.purchase}
              onChange={(e) => setField('purchase', e.target.value)}
              aria-invalid={Boolean(errors.purchase)}
              className={`${inputBase} tabular-nums ${errors.purchase ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.purchase && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.purchase}</p>
            )}
          </div>

          <div>
            <label htmlFor="warrantyMonths" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              مدة الضمان (بالأشهر) *
            </label>
            <input
              id="warrantyMonths"
              type="number"
              min={1}
              max={240}
              value={values.months}
              onChange={(e) => setField('months', e.target.value)}
              aria-invalid={Boolean(errors.months)}
              className={`${inputBase} tabular-nums ${errors.months ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MONTH_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setField('months', String(preset))}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums transition-colors ${
                    Number(values.months) === preset
                      ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]'
                      : 'border-[#dcebe2] bg-white text-[#5d786a] hover:border-[#b7d6c4] hover:text-[#0f5132]'
                  }`}
                >
                  {preset === 6 ? '6 أشهر' : `${preset} شهراً`}
                </button>
              ))}
            </div>
            {errors.months && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.months}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="purchasePrice" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              قيمة الشراء (ر.س)
            </label>
            <input
              id="purchasePrice"
              type="number"
              min={0}
              step="0.01"
              value={values.price}
              onChange={(e) => setField('price', e.target.value)}
              placeholder="0.00"
              aria-invalid={Boolean(errors.price)}
              className={`${inputBase} tabular-nums ${errors.price ? 'border-[#c84b4b]' : 'border-[#dcebe2] focus:border-[#198754]'}`}
            />
            {errors.price && (
              <p className="mt-1 text-[12px] font-medium text-[#c84b4b]">{errors.price}</p>
            )}
          </div>

          {/* 7-day Exchange & Return Reminder Toggle */}
          <div className="sm:col-span-2">
            <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-4 py-3">
              <span>
                <span className="block text-[13px] font-semibold text-[#0f5132]">
                  تذكير مدة الاستبدال والاسترجاع (7 أيام)
                </span>
                <span className="block text-[11px] text-[#5d786a]">
                  يعرض عداداً تنازلياً وتنبيهاً خلال أول 7 أيام من تاريخ الشراء
                </span>
              </span>
              <input
                type="checkbox"
                checked={values.returnReminderEnabled}
                onChange={(e) => setField('returnReminderEnabled', e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#198754]"
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="notes" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
              ملاحظات وشروط الضمان
            </label>
            <textarea
              id="notes"
              rows={3}
              value={values.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="مثال: الضمان يشمل القطع والعمالة ولا يشمل الكسر أو السوائل..."
              className="w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2.5 text-[14px] text-[#0f2e20] placeholder:text-[#5d786a] focus:border-[#198754] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#e8f2ec] pt-5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#dcebe2] bg-white px-5 text-[13px] font-semibold text-[#3f5c4d] hover:bg-[#f4faf6]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#198754] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#146c43]"
          >
            {isEditing ? 'حفظ التعديلات' : 'حفظ الضمان'}
          </button>
        </div>
      </div>

      {/* Receipt upload + live summary */}
      <div className="flex flex-col gap-5 lg:col-span-4">
        <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-[14px] font-bold text-[#0f5132]">مرفق الفاتورة (IndexedDB)</h3>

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
              accept="image/*,.pdf"
              onChange={handleFileChange}
              className="hidden"
              aria-label="رفع صورة الفاتورة أو ملف PDF"
            />

            {values.receipt ? (
              <div className="space-y-3">
                {values.receipt.mimeType.startsWith('image/') ? (
                  <img
                    src={values.receipt.dataUrl}
                    alt="معاينة الفاتورة"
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
                  <span className="block truncate font-semibold text-[#0f2e20]">
                    {values.receipt.name}
                  </span>
                  <span className="tabular-nums">{formatFileSize(values.receipt.sizeBytes)}</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] rounded-lg border border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    تغيير الملف
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setField('receipt', undefined);
                      setField('receiptMeta', undefined);
                    }}
                    aria-label="حذف المرفق"
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#f5d0d0] bg-white px-3 text-[12px] font-semibold text-[#c84b4b] hover:bg-[#fceeee]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>إزالة</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-5">
                <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-[#e8f5ee] text-[#198754]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-[14px] font-bold text-[#0f5132]">اسحب الفاتورة هنا</p>
                <p className="mt-1 text-[12px] text-[#5d786a]">
                  PNG أو JPG أو PDF — حتى 15 ميجابايت
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 min-h-[44px] rounded-xl border border-[#b7d6c4] bg-white px-4 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                >
                  اختيار ملف من الجهاز
                </button>
              </div>
            )}
          </div>

          {uploadError && (
            <p className="mt-2.5 text-[12px] font-medium text-[#c84b4b]">{uploadError}</p>
          )}
          <p className="mt-2.5 text-[11px] leading-relaxed text-[#5d786a]">
            تُضغط الصور وتُحفظ في قاعدة بيانات المتصفح <span className="font-mono">IndexedDB</span> لتعمل بالكامل بدون إنترنت ودون استهلاك مساحة البيانات النصية.
          </p>
        </div>

        <div className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[#0f5132]">
            <Calendar className="h-4 w-4 text-[#198754]" />
            <span>معاينة مدة الضمان</span>
          </div>
          {previewExpiryDate ? (
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-[#5d786a]">تاريخ البداية</dt>
                <dd className="font-semibold tabular-nums text-[#0f2e20]">
                  {formatArabicDate(values.purchase)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#5d786a]">المدة</dt>
                <dd className="font-semibold text-[#0f2e20]">
                  {formatDurationArabic(numericMonths)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#e8f2ec] pt-2.5">
                <dt className="font-semibold text-[#0f5132]">ينتهي في</dt>
                <dd className="font-bold tabular-nums text-[#198754]">
                  {formatArabicDate(previewExpiryDate)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-[12px] text-[#5d786a]">
              أدخل تاريخ شراء صحيح ومدة الضمان لعرض تاريخ الانتهاء تلقائياً.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
