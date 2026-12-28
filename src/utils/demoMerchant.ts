import type {
  Claim,
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  PortalSession,
  SecurityAlertEvent,
  Warranty,
} from '../types/warranty';

/**
 * Isolated demo business («منشأة تجريبية») for design work only.
 *
 * Safety contract:
 * - No Firebase account, no password, no Firestore reads/writes.
 * - Demo records live in their own state + one dedicated localStorage key,
 *   never in the real warranties/claims/offers/branches/settings stores.
 * - Every record id is prefixed `demo-` and the store name is clearly
 *   labelled «تجريبية», so sample data can never pass as real data.
 * - Entering/exiting demo mode never signs the real account out and never
 *   touches the real portal session.
 */
export const DEMO_MERCHANT_NAME = 'منشأة تجريبية — للتصميم فقط';
export const DEMO_MERCHANT_CR = '7000000000';
export const DEMO_STORAGE_KEY = 'smart-dhamani-demo-merchant-v1';

export interface DemoMerchantState {
  session: PortalSession;
  warranties: Warranty[];
  claims: Claim[];
  offers: MerchantOffer[];
  branches: MerchantBranch[];
  settings: MerchantSettings;
  securityAlerts: SecurityAlertEvent[];
}

function isoDaysFrom(base: Date, days: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
  return d.toISOString().slice(0, 10);
}

function demoWarranty(
  base: Date,
  partial: Partial<Warranty> & Pick<Warranty, 'id' | 'product' | 'brand' | 'invoice' | 'price' | 'category' | 'consumerPhone'>,
  purchaseDaysAgo: number,
  months: number
): Warranty {
  const purchase = isoDaysFrom(base, -purchaseDaysAgo);
  return {
    store: DEMO_MERCHANT_NAME,
    branch: 'الفرع الرئيسي — الرياض (تجريبي)',
    serialNumber: `DEMO-SN-${partial.id.replace('demo-w', '')}000`,
    storePhone: '920000000',
    purchase,
    months,
    notes: 'بيانات عينة للتصميم فقط — ليست فاتورة حقيقية.',
    merchantCR: DEMO_MERCHANT_CR,
    issuedByMerchant: true,
    deliveryStatus: 'delivered',
    consumerAcceptanceStatus: 'accepted',
    invoiceStatus: 'valid',
    verificationStatus: 'warning',
    verificationIssues: ['فاتورة تجريبية للتصميم — غير موثقة'],
    createdAt: purchase,
    ...partial,
  };
}

export function createDemoMerchantState(now: Date = new Date()): DemoMerchantState {
  const warranties: Warranty[] = [
    demoWarranty(now, { id: 'demo-w1', product: 'هاتف ذكي 256GB (عينة)', brand: 'DemoPhone', invoice: 'DEMO-INV-1001', price: '3499', category: 'إلكترونيات', consumerPhone: '0500000001' }, 12, 24),
    demoWarranty(now, { id: 'demo-w2', product: 'لابتوب 14 بوصة (عينة)', brand: 'DemoBook', invoice: 'DEMO-INV-1002', price: '5299', category: 'إلكترونيات', consumerPhone: '0500000002' }, 45, 24),
    demoWarranty(now, { id: 'demo-w3', product: 'ثلاجة بابين 18 قدم (عينة)', brand: 'DemoCool', invoice: 'DEMO-INV-1003', price: '2899', category: 'أجهزة منزلية', consumerPhone: '0500000001' }, 90, 24),
    demoWarranty(now, { id: 'demo-w4', product: 'غسالة 10 كجم (عينة)', brand: 'DemoWash', invoice: 'DEMO-INV-1004', price: '2199', category: 'أجهزة منزلية', consumerPhone: '0500000003' }, 180, 12),
    // Expiring soon (warning) and expired samples so every status shows.
    demoWarranty(now, { id: 'demo-w5', product: 'سماعات لاسلكية (عينة)', brand: 'DemoSound', invoice: 'DEMO-INV-1005', price: '649', category: 'إلكترونيات', consumerPhone: '0500000004' }, 345, 12),
    demoWarranty(now, { id: 'demo-w6', product: 'مكيف سبليت 18000 (عينة)', brand: 'DemoAir', invoice: 'DEMO-INV-1006', price: '3199', category: 'أجهزة منزلية', consumerPhone: '0500000005' }, 400, 12),
    demoWarranty(now, { id: 'demo-w7', product: 'شاشة 55 بوصة (عينة)', brand: 'DemoView', invoice: 'DEMO-INV-1007', price: '2499', category: 'إلكترونيات', consumerPhone: '0500000002' }, 30, 24),
    demoWarranty(now, { id: 'demo-w8', product: 'كنبة ثلاثية (عينة)', brand: 'DemoHome', invoice: 'DEMO-INV-1008', price: '1899', category: 'أثاث', consumerPhone: '0500000006' }, 60, 12),
  ];

  const claims: Claim[] = [
    {
      id: 'demo-c1', refNumber: 'DEMO-CLM-2001', warrantyId: 'demo-w4',
      warrantyProduct: warranties[3].product, warrantyBrand: warranties[3].brand,
      store: DEMO_MERCHANT_NAME, invoice: warranties[3].invoice,
      serialNumber: warranties[3].serialNumber, type: 'repair', status: 'under_review',
      issueDescription: 'مطالبة عينة: صوت غير طبيعي أثناء العصر (للتصميم فقط).',
      contactPhone: '0500000003',
      createdAt: isoDaysFrom(now, -2), updatedAt: isoDaysFrom(now, -1),
    },
    {
      id: 'demo-c2', refNumber: 'DEMO-CLM-2002', warrantyId: 'demo-w2',
      warrantyProduct: warranties[1].product, warrantyBrand: warranties[1].brand,
      store: DEMO_MERCHANT_NAME, invoice: warranties[1].invoice,
      serialNumber: warranties[1].serialNumber, type: 'repair', status: 'approved',
      issueDescription: 'مطالبة عينة: فحص بطارية معتمد (للتصميم فقط).',
      contactPhone: '0500000002',
      createdAt: isoDaysFrom(now, -9), updatedAt: isoDaysFrom(now, -5),
    },
    {
      id: 'demo-c3', refNumber: 'DEMO-CLM-2003', warrantyId: 'demo-w1',
      warrantyProduct: warranties[0].product, warrantyBrand: warranties[0].brand,
      store: DEMO_MERCHANT_NAME, invoice: warranties[0].invoice,
      serialNumber: warranties[0].serialNumber, type: 'replacement', status: 'completed',
      issueDescription: 'مطالبة عينة مكتملة: استبدال ملحق (للتصميم فقط).',
      contactPhone: '0500000001',
      createdAt: isoDaysFrom(now, -20), updatedAt: isoDaysFrom(now, -14),
    },
  ];

  const offers: MerchantOffer[] = [
    {
      id: 'demo-o1', merchantName: DEMO_MERCHANT_NAME, merchantCR: DEMO_MERCHANT_CR,
      title: 'عرض تجريبي: خصم 15% على الصيانة', description: 'عرض عينة للتصميم فقط — لا يُرسل لأي عميل حقيقي.',
      offerType: 'discount', discountValue: '15', promoCode: 'DEMO15',
      targetAudience: 'all', validUntil: isoDaysFrom(now, 30), status: 'active',
      createdAt: isoDaysFrom(now, -3),
    },
    {
      id: 'demo-o2', merchantName: DEMO_MERCHANT_NAME, merchantCR: DEMO_MERCHANT_CR,
      title: 'عرض تجريبي: تمديد ضمان سنة', description: 'عرض عينة موقوف للتصميم فقط.',
      offerType: 'extended_warranty', discountValue: '12', promoCode: 'DEMOEXT',
      targetAudience: 'expiring_soon', validUntil: isoDaysFrom(now, 60), status: 'paused',
      createdAt: isoDaysFrom(now, -15),
    },
  ];

  const branches: MerchantBranch[] = [
    { id: 'demo-b1', merchantName: DEMO_MERCHANT_NAME, name: 'الفرع الرئيسي — الرياض (تجريبي)', city: 'الرياض', address: 'حي تجريبي، شارع العينة 1', phone: '920000000', workingHours: '9:00 - 22:00', isMain: true },
    { id: 'demo-b2', merchantName: DEMO_MERCHANT_NAME, name: 'فرع جدة (تجريبي)', city: 'جدة', address: 'حي تجريبي، شارع العينة 2', phone: '920000001', workingHours: '9:00 - 22:00', isMain: false },
  ];

  return {
    session: {
      role: 'merchant',
      merchantName: DEMO_MERCHANT_NAME,
      merchantCR: DEMO_MERCHANT_CR,
      branch: branches[0].name,
      city: 'الرياض',
      isGuest: true,
      rememberMe: false,
      loggedInAt: now.toISOString(),
    },
    warranties,
    claims,
    offers,
    branches,
    settings: {
      defaultWarrantyMonths: 24,
      autoReturnWindowDays: 7,
      autoNotifyOnIssue: true,
      autoNotifyExpiringDays: 30,
      vatNumber: '',
      invoicePrefix: 'DEMO-INV-',
      receiptFooterNote: 'فاتورة تجريبية للتصميم فقط — ليست مستنداً حقيقياً.',
      supportEmail: '',
      supportPhone: '920000000',
      whatsappNumber: '',
      website: '',
      logoTagline: 'منشأة تجريبية لتصميم قسم الشركات',
    },
    securityAlerts: [],
  };
}

/** True only for records that belong to the isolated demo dataset. */
export function isDemoRecordId(id: string): boolean {
  return id.startsWith('demo-');
}

export function loadDemoMerchantState(): DemoMerchantState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoMerchantState;
      // Refuse anything that is not recognisably the demo dataset.
      if (
        parsed?.session?.merchantName === DEMO_MERCHANT_NAME &&
        Array.isArray(parsed.warranties) &&
        parsed.warranties.every((w) => isDemoRecordId(w.id) && w.store === DEMO_MERCHANT_NAME) &&
        Array.isArray(parsed.claims) &&
        Array.isArray(parsed.offers) &&
        Array.isArray(parsed.branches) &&
        parsed.settings
      ) {
        return parsed;
      }
    }
  } catch { /* fall through to a fresh sample */ }
  return createDemoMerchantState();
}

export function saveDemoMerchantState(state: DemoMerchantState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch { /* demo edits simply will not persist */ }
}

export function resetDemoMerchantState(): DemoMerchantState {
  const fresh = createDemoMerchantState();
  saveDemoMerchantState(fresh);
  return fresh;
}
