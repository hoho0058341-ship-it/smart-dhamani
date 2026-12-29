import type { Claim, ReceiptAttachment, UserProfile, Warranty, WarrantyStatusInfo } from '../types/warranty';
import { useLanguage } from '../i18n';

export type PrintPayload =
  | { kind: 'warranty'; warranty: Warranty; status: WarrantyStatusInfo; receipt?: ReceiptAttachment | null }
  | { kind: 'claim'; claim: Claim; warranty?: Warranty; receipt?: ReceiptAttachment | null };

interface PrintSheetProps {
  payload: PrintPayload | null;
  profile: UserProfile;
}

export function PrintSheet({ payload, profile }: PrintSheetProps) {
  const {
    t,
    lang,
    dir,
    formatDate,
    formatDuration,
    formatWarrantyDuration,
    formatSAR,
    formatCategory,
    formatWarrantyStatus,
    formatClaimStatus,
    formatClaimType,
  } = useLanguage();
  const isEn = lang === 'en';

  if (!payload) return null;

  const receiptImage =
    payload.receipt?.mimeType.startsWith('image/')
      ? payload.receipt.dataUrl
      : payload.warranty?.receipt?.mimeType.startsWith('image/')
        ? payload.warranty.receipt.dataUrl
        : null;

  return (
    <section
      dir={dir}
      className="print-only hidden bg-white text-[#0f2e20]"
      aria-hidden="true"
    >
      <div className="mb-8 flex items-start justify-between border-b-2 border-[#0f4c2c] pb-5">
        <div className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}logo-shield.png`}
            alt={t.brandName}
            className="h-12 w-12 object-contain"
          />
          <div>
            <h1 className="text-2xl font-bold text-[#0f4c2c]">{t.brandName}</h1>
            <p className="mt-0.5 text-sm text-[#3f5c4d]">
              {payload.kind === 'warranty'
                ? isEn
                  ? 'Warranty Certificate & Details Card'
                  : 'بطاقة شهادة وبيانات الضمان'
                : isEn
                  ? 'Official Warranty Claim Form'
                  : 'بطاقة مطالبة ضمان رسمية'}
            </p>
          </div>
        </div>
        <div className="text-end text-xs text-[#3f5c4d]">
          <div>
            {isEn ? 'Issued:' : 'تاريخ الإصدار:'} {formatDate(new Date().toISOString().slice(0, 10))}
          </div>
          {payload.kind === 'claim' && (
            <div className="mt-1 font-mono font-semibold text-[#0f4c2c]" dir="ltr">
              {payload.claim.refNumber}
            </div>
          )}
        </div>
      </div>

      {payload.kind === 'warranty' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-4 text-lg font-bold text-[#0f4c2c]">
              {payload.warranty.product}
            </h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Brand' : 'العلامة التجارية'}</dt>
                <dd className="mt-1 font-semibold">{payload.warranty.brand}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Category' : 'التصنيف'}</dt>
                <dd className="mt-1 font-semibold">{formatCategory(payload.warranty.category)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Store / Agent' : 'المتجر / الوكيل'}</dt>
                <dd className="mt-1 font-semibold">
                  {payload.warranty.store}
                  {payload.warranty.branch ? ` (${payload.warranty.branch})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{t.warranties.invoiceNo}</dt>
                <dd className="mt-1 text-start font-mono font-semibold" dir="ltr">
                  {payload.warranty.invoice || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Serial / IMEI' : 'الرقم التسلسلي (Serial/IMEI)'}</dt>
                <dd className="mt-1 text-start font-mono font-semibold" dir="ltr">
                  {payload.warranty.serialNumber || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Purchase Price' : 'قيمة الشراء'}</dt>
                <dd className="mt-1 font-semibold">{formatSAR(payload.warranty.price)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{t.warranties.purchaseDate}</dt>
                <dd className="mt-1 font-semibold">{formatDate(payload.warranty.purchase)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{t.warranties.expiryDate}</dt>
                <dd className="mt-1 font-semibold">{formatDate(payload.status.endDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Duration' : 'مدة الضمان'}</dt>
                <dd className="mt-1 font-semibold">{formatWarrantyDuration(payload.warranty)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Status' : 'الحالة الحالية'}</dt>
                <dd className="mt-1 font-semibold">{formatWarrantyStatus(payload.status.key)}</dd>
              </div>
            </dl>
            {payload.warranty.notes && (
              <div className="mt-5 border-t border-[#dcebe2] pt-4 text-sm">
                <div className="text-xs text-[#5d786a]">{isEn ? 'Notes' : 'ملاحظات'}</div>
                <p className="mt-1 leading-relaxed">{payload.warranty.notes}</p>
              </div>
            )}
          </div>

          {receiptImage && (
            <div className="rounded-xl border border-[#c2dccd] p-4">
              <div className="mb-3 text-xs font-semibold text-[#5d786a]">
                {isEn ? 'Attached Receipt Image' : 'صورة الفاتورة المرفقة'}
              </div>
              <img
                src={receiptImage}
                alt={isEn ? 'Receipt image' : 'صورة الفاتورة'}
                className="mx-auto max-h-[420px] rounded border border-[#dcebe2] object-contain"
              />
            </div>
          )}
        </div>
      )}

      {payload.kind === 'claim' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-3 text-base font-bold text-[#0f4c2c]">
              {isEn ? 'Customer Details' : 'بيانات العميل'}
            </h2>
            <dl className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Name' : 'الاسم'}</dt>
                <dd className="mt-1 font-semibold">{profile.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Contact Number' : 'رقم التواصل'}</dt>
                <dd className="mt-1 text-start font-mono font-semibold" dir="ltr">
                  {payload.claim.contactPhone || profile.phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Email' : 'البريد الإلكتروني'}</dt>
                <dd className="mt-1 text-start font-semibold" dir="ltr">{profile.email}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-3 text-base font-bold text-[#0f4c2c]">
              {isEn ? 'Device & Claim Details' : 'بيانات الجهاز والمطالبة'}
            </h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Product' : 'المنتج'}</dt>
                <dd className="mt-1 font-semibold">{payload.claim.warrantyProduct}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Brand' : 'العلامة التجارية'}</dt>
                <dd className="mt-1 font-semibold">{payload.claim.warrantyBrand}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Store / Agent' : 'المتجر / الوكيل'}</dt>
                <dd className="mt-1 font-semibold">{payload.claim.store}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{t.warranties.invoiceNo}</dt>
                <dd className="mt-1 text-start font-mono font-semibold" dir="ltr">
                  {payload.claim.invoice || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Claim Type' : 'نوع المطالبة'}</dt>
                <dd className="mt-1 font-semibold">{formatClaimType(payload.claim.type)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Claim Status' : 'حالة المطالبة'}</dt>
                <dd className="mt-1 font-semibold">{formatClaimStatus(payload.claim.status)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Submitted Date' : 'تاريخ تقديم المطالبة'}</dt>
                <dd className="mt-1 font-semibold">{formatDate(payload.claim.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">{isEn ? 'Serial Number' : 'الرقم التسلسلي'}</dt>
                <dd className="mt-1 text-start font-mono font-semibold" dir="ltr">
                  {payload.claim.serialNumber || '—'}
                </dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-[#dcebe2] pt-4 text-sm">
              <div className="text-xs font-semibold text-[#5d786a]">
                {isEn ? 'Fault / Issue Description' : 'وصف العطل / المشكلة'}
              </div>
              <p className="mt-1.5 leading-relaxed">{payload.claim.issueDescription}</p>
            </div>
          </div>

          {receiptImage && (
            <div className="rounded-xl border border-[#c2dccd] p-4">
              <div className="mb-3 text-xs font-semibold text-[#5d786a]">
                {isEn ? 'Attached Receipt Image' : 'صورة الفاتورة المرفقة'}
              </div>
              <img
                src={receiptImage}
                alt={isEn ? 'Receipt image' : 'صورة الفاتورة'}
                className="mx-auto max-h-[380px] rounded border border-[#dcebe2] object-contain"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-[#3f5c4d]">
            <div className="border-t border-[#8aa998] pt-2">
              {isEn ? 'Customer Signature' : 'توقيع العميل'}
            </div>
            <div className="border-t border-[#8aa998] pt-2">
              {isEn ? 'Store / Service Center Receipt' : 'استلام المتجر / مركز الصيانة'}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
