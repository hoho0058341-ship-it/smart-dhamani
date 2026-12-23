import type { Claim, ReceiptAttachment, UserProfile, Warranty, WarrantyStatusInfo } from '../types/warranty';
import {
  CLAIM_STATUS_META,
  CLAIM_TYPE_LABELS,
  formatArabicDate,
  formatDurationArabic,
  formatSAR,
} from '../utils/warrantyLogic';

export type PrintPayload =
  | { kind: 'warranty'; warranty: Warranty; status: WarrantyStatusInfo; receipt?: ReceiptAttachment | null }
  | { kind: 'claim'; claim: Claim; warranty?: Warranty; receipt?: ReceiptAttachment | null };

interface PrintSheetProps {
  payload: PrintPayload | null;
  profile: UserProfile;
}

export function PrintSheet({ payload, profile }: PrintSheetProps) {
  if (!payload) return null;

  const receiptImage =
    payload.receipt?.mimeType.startsWith('image/')
      ? payload.receipt.dataUrl
      : payload.warranty?.receipt?.mimeType.startsWith('image/')
        ? payload.warranty.receipt.dataUrl
        : null;

  return (
    <section
      dir="rtl"
      className="print-only hidden bg-white text-[#0f2e20]"
      aria-hidden="true"
    >
      <div className="mb-8 flex items-start justify-between border-b-2 border-[#0f5132] pb-5">
        <div className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}logo-shield.png`}
            alt="شعار ضماني الذكي"
            className="h-12 w-12 object-contain"
          />
          <div>
            <h1 className="text-2xl font-bold text-[#0f5132]">ضماني الذكي | Smart Dhamani</h1>
            <p className="mt-0.5 text-sm text-[#3f5c4d]">
              {payload.kind === 'warranty'
                ? 'بطاقة شهادة وبيانات الضمان'
                : 'بطاقة مطالبة ضمان رسمية'}
            </p>
          </div>
        </div>
        <div className="text-left text-xs text-[#3f5c4d]">
          <div>تاريخ الإصدار: {formatArabicDate(new Date())}</div>
          {payload.kind === 'claim' && (
            <div className="mt-1 font-mono font-semibold text-[#0f5132]" dir="ltr">
              {payload.claim.refNumber}
            </div>
          )}
        </div>
      </div>

      {payload.kind === 'warranty' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-4 text-lg font-bold text-[#0f5132]">
              {payload.warranty.product}
            </h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">العلامة التجارية</dt>
                <dd className="mt-1 font-semibold">{payload.warranty.brand}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">التصنيف</dt>
                <dd className="mt-1 font-semibold">{payload.warranty.category}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">المتجر / الوكيل</dt>
                <dd className="mt-1 font-semibold">
                  {payload.warranty.store}
                  {payload.warranty.branch ? ` (${payload.warranty.branch})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">رقم الفاتورة</dt>
                <dd className="mt-1 text-right font-mono font-semibold" dir="ltr">
                  {payload.warranty.invoice || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">الرقم التسلسلي (Serial/IMEI)</dt>
                <dd className="mt-1 text-right font-mono font-semibold" dir="ltr">
                  {payload.warranty.serialNumber || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">قيمة الشراء</dt>
                <dd className="mt-1 font-semibold">{formatSAR(payload.warranty.price)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">تاريخ الشراء</dt>
                <dd className="mt-1 font-semibold">{formatArabicDate(payload.warranty.purchase)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">تاريخ انتهاء الضمان</dt>
                <dd className="mt-1 font-semibold">{formatArabicDate(payload.status.endDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">مدة الضمان</dt>
                <dd className="mt-1 font-semibold">{formatDurationArabic(payload.warranty.months)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">الحالة الحالية</dt>
                <dd className="mt-1 font-semibold">{payload.status.label}</dd>
              </div>
            </dl>
            {payload.warranty.notes && (
              <div className="mt-5 border-t border-[#dcebe2] pt-4 text-sm">
                <div className="text-xs text-[#5d786a]">ملاحظات</div>
                <p className="mt-1 leading-relaxed">{payload.warranty.notes}</p>
              </div>
            )}
          </div>

          {receiptImage && (
            <div className="rounded-xl border border-[#c2dccd] p-4">
              <div className="mb-3 text-xs font-semibold text-[#5d786a]">صورة الفاتورة المرفقة</div>
              <img
                src={receiptImage}
                alt="صورة الفاتورة"
                className="mx-auto max-h-[420px] rounded border border-[#dcebe2] object-contain"
              />
            </div>
          )}
        </div>
      )}

      {payload.kind === 'claim' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-3 text-base font-bold text-[#0f5132]">بيانات العميل</h2>
            <dl className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">الاسم</dt>
                <dd className="mt-1 font-semibold">{profile.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">رقم التواصل</dt>
                <dd className="mt-1 text-right font-mono font-semibold" dir="ltr">
                  {payload.claim.contactPhone || profile.phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">البريد الإلكتروني</dt>
                <dd className="mt-1 text-right font-semibold" dir="ltr">{profile.email}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#c2dccd] p-5">
            <h2 className="mb-3 text-base font-bold text-[#0f5132]">بيانات الجهاز والمطالبة</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#5d786a]">المنتج</dt>
                <dd className="mt-1 font-semibold">{payload.claim.warrantyProduct}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">العلامة التجارية</dt>
                <dd className="mt-1 font-semibold">{payload.claim.warrantyBrand}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">المتجر / الوكيل</dt>
                <dd className="mt-1 font-semibold">{payload.claim.store}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">رقم الفاتورة</dt>
                <dd className="mt-1 text-right font-mono font-semibold" dir="ltr">
                  {payload.claim.invoice || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">نوع المطالبة</dt>
                <dd className="mt-1 font-semibold">{CLAIM_TYPE_LABELS[payload.claim.type]}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">حالة المطالبة</dt>
                <dd className="mt-1 font-semibold">{CLAIM_STATUS_META[payload.claim.status].label}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">تاريخ تقديم المطالبة</dt>
                <dd className="mt-1 font-semibold">{formatArabicDate(payload.claim.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5d786a]">الرقم التسلسلي</dt>
                <dd className="mt-1 text-right font-mono font-semibold" dir="ltr">
                  {payload.claim.serialNumber || '—'}
                </dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-[#dcebe2] pt-4 text-sm">
              <div className="text-xs font-semibold text-[#5d786a]">وصف العطل / المشكلة</div>
              <p className="mt-1.5 leading-relaxed">{payload.claim.issueDescription}</p>
            </div>
          </div>

          {receiptImage && (
            <div className="rounded-xl border border-[#c2dccd] p-4">
              <div className="mb-3 text-xs font-semibold text-[#5d786a]">صورة الفاتورة المرفقة</div>
              <img
                src={receiptImage}
                alt="صورة الفاتورة"
                className="mx-auto max-h-[380px] rounded border border-[#dcebe2] object-contain"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-[#3f5c4d]">
            <div className="border-t border-[#8aa998] pt-2">توقيع العميل</div>
            <div className="border-t border-[#8aa998] pt-2">استلام المتجر / مركز الصيانة</div>
          </div>
        </div>
      )}
    </section>
  );
}
