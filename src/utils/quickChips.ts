/**
 * Quick Chips + optional-field defaults for the warranty preview screen
 * («معاينة بيانات الضمان المستخرجة») and merchant issuance («إصدار ضمان جديد»).
 *
 * Every field that does not come out of the barcode/QR is optional: saving
 * is never blocked by an empty field, and organized defaults are applied
 * at save time instead of invented "verified" data.
 */

export const OPTIONAL_PLACEHOLDER_AR = 'اختياري (يُضاف من المتجر أو لاحقاً)';
export const OPTIONAL_PLACEHOLDER_EN = 'Optional (added by the store or later)';
export const DEFAULT_PRODUCT_AR = 'منتج من فاتورة QR';
export const DEFAULT_PRODUCT_EN = 'Product from QR invoice';
export const UNSPECIFIED_AR = 'غير محدد';
export const UNSPECIFIED_EN = 'Unspecified';

export type StoreSector = 'auto' | 'electronics' | 'general';

const AUTO_KEYWORDS = ['قطع غيار', 'سيارات', 'كفرات', 'زيوت', 'ورشة', 'صيانة', 'وكالة'];
const ELECTRONICS_KEYWORDS = [
  'إلكترونيات',
  'الكترونيات',
  'أجهزة',
  'اجهزة',
  'كهربائيات',
  'جوالات',
  'اتصالات',
  'اكسترا',
  'إكسترا',
  'جرير',
  'المنزل',
];

export function detectStoreSector(storeName?: string | null): StoreSector {
  const name = (storeName || '').trim();
  if (!name) return 'general';
  if (AUTO_KEYWORDS.some((k) => name.includes(k))) return 'auto';
  if (ELECTRONICS_KEYWORDS.some((k) => name.includes(k))) return 'electronics';
  return 'general';
}

export const AUTO_PRODUCTS = [
  'عكس يسار', 'عكس يمين', 'مساعد أمامي يمين', 'مساعد أمامي يسار', 'مقص أمامي',
  'مسمار توازن', 'كرسي مكينة', 'فحمات أمامية', 'هوبات', 'فلتر زيت', 'فلتر هواء',
  'بطارية سيارة', 'دينمو', 'سلف', 'طرمبة بنزين', 'بواجي', 'كويل', 'رديتر', 'كمبروسر مكيف',
];

export const AUTO_BRANDS = [
  'تويوتا (Toyota)', 'هيونداي (Hyundai)', 'كيا (Kia)', 'نيسان (Nissan)', 'فورد (Ford)',
  'شفروليه (Chevrolet)', 'جي إم سي (GMC)', 'مازدا (Mazda)', 'هوندا (Honda)',
  'ميتسوبيشي (Mitsubishi)', 'شانجان (Changan)', 'إم جي (MG)', 'مرسيدس', 'بي إم دبليو',
  'دينسو (Denso)', 'بوش (Bosch)', 'إيه سي ديلكو (ACDelco)', 'إن جي كيه (NGK)',
  'أصلي / وكالة', 'تجاري / درجة أولى',
];

export const ELECTRONICS_PRODUCTS = [
  'مكيف سبليت', 'مكيف شباك', 'ثلاجة', 'فريزر', 'غسالة ملابس', 'غسالة صحون',
  'شاشة تلفزيون', 'ميكرويف', 'فرن كهربائي', 'مكنسة كهربائية', 'مروحة', 'جوال',
  'شاحن أصلي', 'سماعة', 'ساعة ذكية', 'لابتوب', 'تابلت', 'راوتر',
];

export const ELECTRONICS_BRANDS = [
  'آبل (Apple)', 'سامسونج (Samsung)', 'إل جي (LG)', 'سوني (Sony)', 'تي سي إل (TCL)',
  'شاومي (Xiaomi)', 'هواوي (Huawei)', 'هونر (Honor)', 'أنكر (Anker)', 'جري (Gree)',
  'ميديا (Midea)', 'باناسونيك (Panasonic)', 'توشيبا (Toshiba)', 'فيليبس (Philips)',
  'ديل (Dell)', 'إتش بي (HP)', 'لينوفو (Lenovo)', 'نيكاي (Nikai)', 'دانسات (Dansat)',
];

export const GENERAL_PRODUCTS = ['جهاز كهربائي', 'قطعة غيار', 'جوال / إكسسوار'];
export const GENERAL_BRANDS = ['أصلي / وكالة'];

export function quickChipsFor(
  storeName: string | null | undefined,
  field: 'product' | 'brand'
): string[] {
  const sector = detectStoreSector(storeName);
  if (sector === 'auto') return field === 'product' ? AUTO_PRODUCTS : AUTO_BRANDS;
  if (sector === 'electronics')
    return field === 'product' ? ELECTRONICS_PRODUCTS : ELECTRONICS_BRANDS;
  return field === 'product' ? GENERAL_PRODUCTS : GENERAL_BRANDS;
}

export interface OptionalWarrantyFields {
  product: string;
  brand: string;
  invoice: string;
  serialNumber?: string;
  partNumber?: string;
  storePhone?: string;
}

/**
 * Apply organized defaults to empty optional fields at save time.
 * Product falls back to «منتج من فاتورة QR»; brand/invoice fall back to
 * «غير محدد»; serial/part/contact stay empty (hidden on the card until
 * edited later). Returns whether any default was applied, so callers can
 * mark the record unverified/editable instead of presenting defaults as
 * extracted data.
 */
export function applyOptionalDefaults<T extends OptionalWarrantyFields>(
  fields: T,
  lang: 'ar' | 'en' = 'ar'
): { fields: T; usedDefault: boolean } {
  const unspecified = lang === 'ar' ? UNSPECIFIED_AR : UNSPECIFIED_EN;
  let usedDefault = false;
  const next = { ...fields };
  if (!next.product?.trim()) {
    next.product = lang === 'ar' ? DEFAULT_PRODUCT_AR : DEFAULT_PRODUCT_EN;
    usedDefault = true;
  }
  if (!next.brand?.trim()) {
    next.brand = unspecified;
    usedDefault = true;
  }
  if (!next.invoice?.trim()) {
    next.invoice = unspecified;
    usedDefault = true;
  }
  return { fields: next, usedDefault };
}

export function isUnspecifiedValue(value?: string | null): boolean {
  const v = (value || '').trim();
  return v === UNSPECIFIED_AR || v === UNSPECIFIED_EN;
}

/**
 * Same invoice, different product/serial = another item on the same
 * invoice (multi-product save), not a duplicate. A duplicate is the same
 * invoice AND (same serial, or same product when no serial distinguishes).
 */
export function isSameInvoiceDuplicate(
  existing: { product?: string; serialNumber?: string },
  incoming: { product?: string; serialNumber?: string }
): boolean {
  const norm = (s?: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const exSerial = norm(existing.serialNumber);
  const inSerial = norm(incoming.serialNumber);
  if (exSerial && inSerial) return exSerial === inSerial;
  return norm(existing.product) === norm(incoming.product);
}
