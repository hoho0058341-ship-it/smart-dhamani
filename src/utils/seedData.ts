import type { Claim, UserProfile, Warranty } from '../types/warranty';
import { toISODateUTC } from './warrantyLogic';

function relativeISO(daysFromToday: number): string {
  const now = new Date();
  const base = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  return toISODateUTC(new Date(base));
}

function assetUrl(relativePath: string): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return `${base}${relativePath.replace(/^\//, '')}`;
}

export const DEFAULT_PROFILE: UserProfile = {
  name: 'محمد السعيد',
  email: 'mohammed@email.com',
  phone: '055 842 1903',
  city: 'الرياض',
  warningThresholdDays: 30,
  notificationsEnabled: true,
  avatarUrl: assetUrl('src/assets/images/avatar_mohammed_1798014397475.jpg'),
};

export function createSeedWarranties(): Warranty[] {
  return [
    {
      id: 'seed-1',
      product: 'هاتف آيفون 15 برو',
      brand: 'Apple',
      store: 'آي ستور الرياض',
      branch: 'فرع العليا',
      invoice: 'INV-2026-1842',
      serialNumber: 'F2LZN8Q0P9',
      storePhone: '920001842',
      purchase: relativeISO(-3),
      months: 12,
      price: '5999',
      category: 'إلكترونيات',
      notes: 'يشمل ضمان الوكيل المعتمد لمدة سنة كاملة مع البطارية.',
      imageUrl: assetUrl('src/assets/images/product_smartphone_1798014397541.jpg'),
      returnReminderEnabled: true,
      verifiedStore: true,
      vatNumber: '300000000000003',
      vatAmount: '782.48',
      invoiceTime: '14:22',
      zatcaSignaturePresent: true,
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      createdAt: relativeISO(-3),
    },
    {
      id: 'seed-2',
      product: 'غسالة سامسونج إيكو بابل',
      brand: 'Samsung',
      store: 'اكسترا',
      branch: 'فرع طريق الملك عبدالعزيز',
      invoice: 'EXT-88472',
      serialNumber: 'SMW-90K-4821',
      storePhone: '920004123',
      purchase: relativeISO(-72),
      months: 24,
      price: '2899',
      category: 'أجهزة منزلية',
      notes: 'الصيانة تشمل القطع والعمالة، وضمان المحرك 10 سنوات منفصل.',
      imageUrl: assetUrl('src/assets/images/product_washer_1798014398419.jpg'),
      verifiedStore: true,
      vatNumber: '300000000000013',
      vatAmount: '378.13',
      invoiceTime: '19:05',
      zatcaSignaturePresent: true,
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      createdAt: relativeISO(-72),
    },
    {
      id: 'seed-3',
      product: 'ماكينة قهوة ديلونجي',
      brand: "De'Longhi",
      store: 'ساكو',
      branch: 'فرع الدائري الشمالي',
      invoice: 'SACO-44109',
      serialNumber: 'DLG-EC685-774',
      storePhone: '920000112',
      purchase: relativeISO(-343),
      months: 12,
      price: '1149',
      category: 'أجهزة منزلية',
      notes: 'يجب الاحتفاظ بالفاتورة الأصلية لتغطية استبدال المضخة.',
      imageUrl: assetUrl('src/assets/images/product_espresso_1798014399289.jpg'),
      verifiedStore: true,
      vatNumber: '300000000000023',
      vatAmount: '149.87',
      invoiceTime: '11:40',
      zatcaSignaturePresent: true,
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      serviceHistory: [
        {
          id: 'srv-seed-1',
          date: relativeISO(-60),
          faultDescription: 'تسريب بخار من الصمام',
          status: 'repaired',
          createdAt: relativeISO(-60),
        },
        {
          id: 'srv-seed-2',
          date: relativeISO(-18),
          faultDescription: 'تسريب بخار من الصمام',
          status: 'in_repair',
          createdAt: relativeISO(-18),
        },
      ],
      createdAt: relativeISO(-343),
    },
    {
      id: 'seed-4',
      product: 'سماعة Sony WH-1000XM5',
      brand: 'Sony',
      store: 'نون',
      invoice: 'NOON-55219',
      serialNumber: 'SNY-XM5-21904',
      storePhone: '8001160210',
      purchase: relativeISO(-188),
      months: 6,
      price: '1299',
      category: 'إلكترونيات',
      notes: 'تغطي عيوب التصنيع والصوت دون سوء الاستخدام.',
      imageUrl: assetUrl('src/assets/images/product_headphones_1798014398417.jpg'),
      vatNumber: '300000000000033',
      vatAmount: '169.43',
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      createdAt: relativeISO(-188),
    },
    {
      id: 'seed-5',
      product: 'لابتوب ديل XPS 13',
      brand: 'Dell',
      store: 'جرير',
      branch: 'فرع طريق الملك فهد',
      invoice: 'JR-30281',
      serialNumber: 'DL-XPS13-9821',
      storePhone: '920000089',
      purchase: relativeISO(-472),
      months: 12,
      price: '4799',
      category: 'إلكترونيات',
      notes: 'تم تفعيل الضمان الدولي عبر موقع الشركة عند الشراء.',
      imageUrl: assetUrl('src/assets/images/product_laptop_1798014398883.jpg'),
      vatNumber: '300000000000043',
      vatAmount: '625.96',
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      createdAt: relativeISO(-472),
    },
    {
      id: 'seed-6',
      product: 'كرسي مكتب مريح إيرجو برو',
      brand: 'Steelcase',
      store: 'أبيات',
      invoice: 'ABY-61204',
      serialNumber: 'STC-ERG-5510',
      storePhone: '8001215555',
      purchase: relativeISO(-140),
      months: 36,
      price: '2450',
      category: 'أثاث',
      notes: 'يشمل آلية الهيدروليك والقاعدة المعدنية والمساند.',
      vatNumber: '300000000000053',
      vatAmount: '319.57',
      verificationStatus: 'verified',
      invoiceStatus: 'valid',
      createdAt: relativeISO(-140),
    },
  ];
}

export function createSeedClaims(): Claim[] {
  return [
    {
      id: 'claim-seed-1',
      refNumber: 'CLM-2026-104',
      warrantyId: 'seed-3',
      warrantyProduct: 'ماكينة قهوة ديلونجي',
      warrantyBrand: "De'Longhi",
      store: 'ساكو',
      invoice: 'SACO-44109',
      serialNumber: 'DLG-EC685-774',
      type: 'repair',
      status: 'under_review',
      issueDescription: 'انخفاض ملحوظ في ضغط البخار مع تسريب خفيف من صمام التبخير أثناء التسخين.',
      contactPhone: '055 842 1903',
      createdAt: relativeISO(-4),
      updatedAt: relativeISO(-2),
    },
    {
      id: 'claim-seed-2',
      refNumber: 'CLM-2026-103',
      warrantyId: 'seed-4',
      warrantyProduct: 'سماعة Sony WH-1000XM5',
      warrantyBrand: 'Sony',
      store: 'نون',
      invoice: 'NOON-55219',
      serialNumber: 'SNY-XM5-21904',
      type: 'replacement',
      status: 'approved',
      issueDescription: 'تشويش متقطع في الميكروفون وخاصية عزل الضوضاء في الجهة اليمنى.',
      contactPhone: '055 842 1903',
      createdAt: relativeISO(-21),
      updatedAt: relativeISO(-14),
    },
  ];
}

export const DEFAULT_MERCHANT_SETTINGS = {
  defaultWarrantyMonths: 24,
  autoReturnWindowDays: 7,
  autoNotifyOnIssue: true,
  autoNotifyExpiringDays: 30,
  vatNumber: '310456789000003',
  invoicePrefix: 'INV-2026-',
  receiptFooterNote:
    'يشمل الضمان عيوب التصنيع وفق أنظمة وزارة التجارة السعودية. يرجى إبراز رقم الفاتورة أو البطاقة الرقمية عند الصيانة.',
  supportEmail: 'warranty@elnokhba.sa',
  supportPhone: '0114002200',
  whatsappNumber: '966500112233',
  website: 'https://elnokhba.sa',
  logoTagline: 'شريكك المعتمد في الإلكترونيات والأجهزة المنزلية',
};

export function createSeedBranches(merchantName = 'متجر النخبة للإلكترونيات') {
  return [
    {
      id: 'br-main-1',
      merchantName,
      name: 'الفرع الرئيسي — طريق الملك فهد',
      city: 'الرياض',
      address: 'حي العليا، طريق الملك فهد، بجوار برج الفيصلية',
      phone: '0114002200',
      workingHours: 'يومياً 9:30 صباحاً – 11:00 مساءً',
      isMain: true,
    },
    {
      id: 'br-2',
      merchantName,
      name: 'فرع التحلية',
      city: 'جدة',
      address: 'شارع الأمير محمد بن عبدالعزيز (التحلية)',
      phone: '0126604455',
      workingHours: 'يومياً 10:00 صباحاً – 11:30 مساءً',
      isMain: false,
    },
  ];
}

export function createSeedOffers(
  merchantName = 'متجر النخبة للإلكترونيات',
  merchantCR = '4031000000'
) {
  return [
    {
      id: 'offer-seed-1',
      merchantName,
      merchantCR,
      title: 'تمديد ضمان مجاني لمدة سنة إضافية',
      description:
        'استفد من تمديد ضمان الأجهزة المنزلية والشاشات لمدة 12 شهراً إضافياً عند تجديد العقد قبل انتهاء ضمانك الحالي.',
      offerType: 'extended_warranty' as const,
      discountValue: 'سنة إضافية',
      promoCode: 'DHAMANI12',
      targetAudience: 'all' as const,
      category: 'أجهزة منزلية' as const,
      validUntil: relativeISO(25),
      status: 'active' as const,
      createdAt: relativeISO(-2),
    },
    {
      id: 'offer-seed-2',
      merchantName,
      merchantCR,
      title: 'خصم 15% على الصيانة الوقائية وقطع الغيار',
      description:
        'عرض حصري لحاملي الضمان الرقمي في ضماني الذكي يشمل الفحص الفني وتنظيف الأجهزة وقطع الغيار الأصلية.',
      offerType: 'maintenance' as const,
      discountValue: '15%',
      promoCode: 'CARE15',
      targetAudience: 'expiring_soon' as const,
      category: 'إلكترونيات' as const,
      validUntil: relativeISO(18),
      status: 'active' as const,
      createdAt: relativeISO(-5),
    },
  ];
}
