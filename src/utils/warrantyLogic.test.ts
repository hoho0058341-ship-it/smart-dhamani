import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMonthsClamped,
  buildWarrantiesCSV,
  computeDashboardStats,
  escapeCSVField,
  filterAndSortWarranties,
  generateClaimRef,
  getReturnWindowStatus,
  getWarrantyStatus,
  markTransferredOut,
  maskEmail,
  maskPhone,
  toISODateUTC,
  validateWarrantyForm,
} from './warrantyLogic';
import type { Claim, Warranty, WarrantyFormValues } from '../types/warranty';

const refDate = new Date(Date.UTC(2026, 11, 23)); // 2026-12-23

const sampleWarranties: Warranty[] = [
  {
    id: 'w1',
    product: 'هاتف آيفون 15 برو',
    brand: 'Apple',
    store: 'آي ستور الرياض',
    invoice: 'INV-2026-1842',
    purchase: '2026-09-12',
    months: 12,
    price: '5999',
    category: 'إلكترونيات',
    notes: '',
    createdAt: '2026-09-12',
  },
  {
    id: 'w2',
    product: 'غسالة سامسونج',
    brand: 'Samsung',
    store: 'اكسترا',
    invoice: 'EXT-88472',
    purchase: '2026-10-08',
    months: 24,
    price: '2899',
    category: 'أجهزة منزلية',
    notes: '',
    createdAt: '2026-10-08',
  },
  {
    id: 'w3',
    product: 'ماكينة قهوة ديلونجي',
    brand: "De'Longhi",
    store: 'ساكو',
    invoice: 'SACO-44109',
    purchase: '2026-01-15',
    months: 12,
    price: '1149',
    category: 'أجهزة منزلية',
    notes: '',
    createdAt: '2026-01-15',
  },
  {
    id: 'w4',
    product: 'لابتوب ديل XPS 13',
    brand: 'Dell',
    store: 'جرير',
    invoice: 'JR-30281',
    purchase: '2025-09-05',
    months: 12,
    price: '4799',
    category: 'إلكترونيات',
    notes: '',
    createdAt: '2025-09-05',
  },
];

test('addMonthsClamped handles month-end rollover safely', () => {
  assert.equal(toISODateUTC(addMonthsClamped('2026-01-31', 1)), '2026-02-28');
  assert.equal(toISODateUTC(addMonthsClamped('2024-01-31', 1)), '2024-02-29');
  assert.equal(toISODateUTC(addMonthsClamped('2026-09-12', 12)), '2027-09-12');
});

test('getWarrantyStatus computes active, warning, expired, and exact boundaries', () => {
  const active = getWarrantyStatus(sampleWarranties[0], 60, refDate);
  assert.equal(active.key, 'active');
  assert.equal(active.label, 'نشط');
  assert.ok(active.remainDays > 60);

  const warning = getWarrantyStatus(sampleWarranties[2], 60, refDate);
  assert.equal(warning.key, 'warning');
  assert.equal(warning.label, 'ينتهي قريباً');
  assert.equal(warning.remainDays, 23);

  const expired = getWarrantyStatus(sampleWarranties[3], 60, refDate);
  assert.equal(expired.key, 'expired');
  assert.equal(expired.label, 'منتهي');
  assert.equal(expired.progress, 100);
  assert.ok(expired.remainDays < 0);

  // Exact day 0 boundary should still be warning (expires today)
  const todayBoundary = getWarrantyStatus(
    { purchase: '2025-12-23', months: 12 },
    60,
    refDate
  );
  assert.equal(todayBoundary.key, 'warning');
  assert.equal(todayBoundary.remainDays, 0);
});

test('filterAndSortWarranties filters by query, status, category, and sorts properly', () => {
  const byQuery = filterAndSortWarranties(sampleWarranties, {
    query: 'EXT-88472',
    referenceDate: refDate,
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, 'w2');

  const byWarning = filterAndSortWarranties(sampleWarranties, {
    status: 'warning',
    referenceDate: refDate,
  });
  assert.equal(byWarning.length, 1);
  assert.equal(byWarning[0].id, 'w3');

  const byCategory = filterAndSortWarranties(sampleWarranties, {
    category: 'أجهزة منزلية',
    sort: 'price_desc',
    referenceDate: refDate,
  });
  assert.deepEqual(
    byCategory.map((w) => w.id),
    ['w2', 'w3']
  );

  const byExpiryAsc = filterAndSortWarranties(sampleWarranties, {
    sort: 'expiry_asc',
    referenceDate: refDate,
  });
  assert.equal(byExpiryAsc[0].id, 'w3');
  assert.equal(byExpiryAsc[byExpiryAsc.length - 1].id, 'w4');
});

test('computeDashboardStats tallies counts, protected value, and categories', () => {
  const stats = computeDashboardStats(sampleWarranties, 60, refDate);
  assert.equal(stats.total, 4);
  assert.equal(stats.active, 2);
  assert.equal(stats.warning, 1);
  assert.equal(stats.expired, 1);
  assert.equal(stats.totalProtectedValue, 5999 + 2899 + 1149);
  assert.equal(stats.totalPortfolioValue, 5999 + 2899 + 1149 + 4799);
  assert.equal(stats.categoryBreakdown.length, 2);
});

test('validateWarrantyForm rejects empty or invalid inputs', () => {
  const empty: WarrantyFormValues = {
    product: '',
    brand: '  ',
    store: '',
    branch: '',
    invoice: '',
    vatNumber: '',
    serialNumber: '',
    storePhone: '',
    purchase: '',
    months: '0',
    price: '-10',
    category: 'إلكترونيات',
    notes: '',
    returnReminderEnabled: false,
  };
  const errors = validateWarrantyForm(empty);
  assert.ok(errors.product);
  assert.ok(errors.brand);
  assert.ok(errors.store);
  assert.ok(errors.purchase);
  assert.ok(errors.months);
  assert.ok(errors.price);

  const valid: WarrantyFormValues = {
    ...empty,
    product: 'شاشة LG',
    brand: 'LG',
    store: 'جرير',
    purchase: '2026-11-01',
    months: '24',
    price: '1850',
  };
  assert.deepEqual(validateWarrantyForm(valid), {});
});

test('generateClaimRef increments sequence per year', () => {
  const claims: Claim[] = [
    {
      id: 'c1',
      refNumber: 'CLM-2026-104',
      warrantyId: 'w1',
      warrantyProduct: 'هاتف',
      warrantyBrand: 'Apple',
      store: 'آي ستور',
      invoice: 'INV-1',
      type: 'repair',
      status: 'under_review',
      issueDescription: 'عطل',
      contactPhone: '0500000000',
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
    },
  ];
  assert.equal(generateClaimRef(claims, 2026), 'CLM-2026-105');
  assert.equal(generateClaimRef(claims, 2027), 'CLM-2027-101');
});

test('escapeCSVField and buildWarrantiesCSV handle quoting and formula safety', () => {
  assert.equal(escapeCSVField('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(escapeCSVField('جهاز, حديث'), '"جهاز, حديث"');
  const csv = buildWarrantiesCSV(sampleWarranties.slice(0, 1), 60, refDate);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('هاتف آيفون 15 برو'));
  assert.ok(csv.includes('INV-2026-1842'));
});

test('getReturnWindowStatus handles active window, disabled flag, and expired dates', () => {
  const active = getReturnWindowStatus(
    { purchase: '2026-12-20', returnReminderEnabled: true },
    refDate
  );
  assert.equal(active.active, true);
  assert.equal(active.remainDays, 4);

  const disabled = getReturnWindowStatus(
    { purchase: '2026-12-20', returnReminderEnabled: false },
    refDate
  );
  assert.equal(disabled.active, false);

  const expired = getReturnWindowStatus(
    { purchase: '2026-12-10', returnReminderEnabled: true },
    refDate
  );
  assert.equal(expired.active, false);
  assert.ok(expired.remainDays < 0);
});


test('transferred-out: tab filter, stats exclusion, marking, phone mask', () => {
  const sold = { ...sampleWarranties[0], transferredOut: true };
  const list = [sold, ...sampleWarranties.slice(1)];
  const stats = computeDashboardStats(list, 60, refDate);
  assert.equal(stats.transferred, 1);
  assert.equal(stats.active, 1);
  assert.equal(stats.totalProtectedValue, 2899 + 1149);
  assert.equal(stats.totalPortfolioValue, 2899 + 1149 + 4799);
  assert.deepEqual(
    filterAndSortWarranties(list, { status: 'transferred', referenceDate: refDate }).map((w) => w.id),
    ['w1']
  );
  assert.equal(
    filterAndSortWarranties(list, { status: 'active', referenceDate: refDate }).some((w) => w.id === 'w1'),
    false
  );
  const marked = markTransferredOut(sampleWarranties, [{
    code: 'DHM-TR-2026-ABCD1234', warrantyId: 'w2',
    warrantySnapshot: sampleWarranties[1], fromOwner: 'حسن',
    originalInvoiceFingerprint: 'fp', createdAt: '', expiresAt: '',
    claimed: true, claimedBy: 'سارة', claimedByUid: 'buyer-uid',
    claimedAt: '2026-12-28T01:00:00.000Z',
  }], 'seller-uid');
  assert.equal(marked[1].transferredOut, true);
  assert.equal(marked[1].transferredToName, 'سارة');
  assert.equal(marked[1].transferReference, 'DHM-TR-2026-ABCD1234');
  // Own receipt never marks a sale.
  const own = markTransferredOut(sampleWarranties, [{
    code: 'DHM-TR-2026-ABCD1234', warrantyId: 'w2',
    warrantySnapshot: sampleWarranties[1], fromOwner: 'حسن',
    originalInvoiceFingerprint: 'fp', createdAt: '', expiresAt: '',
    claimed: true, claimedByUid: 'seller-uid',
  }], 'seller-uid');
  assert.equal(own, sampleWarranties);
  // A claimed store-issued link never marks the merchant copy transferred.
  const issuedClaim = markTransferredOut(sampleWarranties, [{
    code: 'DHM-ISS-2026-ABCD2345', warrantyId: 'w2',
    warrantySnapshot: { ...sampleWarranties[1], issuedByMerchant: true },
    fromOwner: 'متجر', originalInvoiceFingerprint: 'fp', createdAt: '', expiresAt: '',
    claimed: true, claimedBy: 'سارة', claimedByUid: 'buyer-uid',
  }], 'seller-uid');
  assert.equal(issuedClaim, sampleWarranties);
  assert.equal(maskPhone('0501235862'), '05****5862');
  assert.equal(maskPhone(undefined), '');
  assert.equal(maskPhone('+966501235862'), '05****5862');
  assert.equal(maskEmail('hassan@example.com'), 'h***@example.com');
  assert.equal(maskEmail(''), '');
});

test('short warranty in days (7/30) expires by days, not months', () => {
  const s = getWarrantyStatus({ purchase: '2026-12-01', months: 1, warrantyDays: 7 }, 30, new Date(Date.UTC(2026, 11, 5)));
  assert.equal(s.endDateIso, '2026-12-08');
  assert.equal(s.totalDays, 7);
  const s30 = getWarrantyStatus({ purchase: '2026-12-01', months: 1, warrantyDays: 30 }, 30, new Date(Date.UTC(2026, 11, 5)));
  assert.equal(s30.endDateIso, '2026-12-31');
});

test('days-based warranty: 1 day and custom days expiry, label and validation', async () => {
  const { formatWarrantyDurationArabic, formatDurationDaysArabic } = await import('./warrantyLogic');
  const oneDay = getWarrantyStatus(
    { purchase: '2026-12-29', months: 0, warrantyDays: 1 },
    30,
    new Date(Date.UTC(2026, 11, 29))
  );
  assert.equal(oneDay.endDateIso, '2026-12-30');
  assert.equal(oneDay.remainDays, 1);
  assert.equal(oneDay.totalDays, 1);
  const expired = getWarrantyStatus(
    { purchase: '2026-12-29', months: 0, warrantyDays: 1 },
    30,
    new Date(Date.UTC(2026, 11, 31))
  );
  assert.equal(expired.key, 'expired');
  const custom = getWarrantyStatus(
    { purchase: '2026-12-29', months: 12, warrantyDays: 45 },
    30,
    new Date(Date.UTC(2026, 11, 29))
  );
  assert.equal(custom.endDateIso, '2027-02-12');
  assert.equal(formatDurationDaysArabic(1), 'يوم واحد');
  assert.equal(formatDurationDaysArabic(2), 'يومان');
  assert.equal(formatDurationDaysArabic(7), '7 أيام');
  assert.equal(formatWarrantyDurationArabic({ months: 0, warrantyDays: 1 }), 'يوم واحد');
  assert.equal(formatWarrantyDurationArabic({ months: 12 }), 'سنة واحدة (12 شهراً)');
  const base: WarrantyFormValues = {
    product: 'منتج', brand: 'علامة', store: 'متجر', branch: '', invoice: '',
    vatNumber: '', serialNumber: '', storePhone: '', purchase: '2026-12-29',
    months: '', durationUnit: 'days', days: '1', price: '', category: 'أخرى',
    notes: '', returnReminderEnabled: false,
  };
  assert.deepEqual(validateWarrantyForm(base), {});
  assert.ok(validateWarrantyForm({ ...base, days: '0' }).days);
  assert.ok(validateWarrantyForm({ ...base, days: '3651' }).days);
});
