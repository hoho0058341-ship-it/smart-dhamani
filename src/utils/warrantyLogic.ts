import type {
  Claim,
  ClaimStatusKey,
  ClaimTypeKey,
  DashboardStats,
  ReturnWindowInfo,
  Warranty,
  WarrantyCategory,
  WarrantyFormErrors,
  WarrantyFormValues,
  WarrantySortKey,
  WarrantyStatusInfo,
  WarrantyFilterKey,
  PendingTransferRecord,
} from '../types/warranty';

export const WARRANTY_CATEGORIES: WarrantyCategory[] = [
  'إلكترونيات',
  'أجهزة منزلية',
  'أثاث',
  'سيارات ومركبات',
  'أخرى',
];

export const CLAIM_STATUS_META: Record<
  ClaimStatusKey,
  { label: string; colorClass: string; bgClass: string }
> = {
  under_review: {
    label: 'قيد المراجعة',
    colorClass: 'text-[#0f5132]',
    bgClass: 'bg-[#e8f5ee]',
  },
  approved: {
    label: 'مقبولة',
    colorClass: 'text-[#198754]',
    bgClass: 'bg-[#e8f5ee]',
  },
  completed: {
    label: 'مكتملة',
    colorClass: 'text-[#3f5c4d]',
    bgClass: 'bg-[#eef4f0]',
  },
  rejected: {
    label: 'مرفوضة',
    colorClass: 'text-[#c84b4b]',
    bgClass: 'bg-[#fceeee]',
  },
};

export const CLAIM_TYPE_LABELS: Record<ClaimTypeKey, string> = {
  repair: 'صيانة وإصلاح',
  replacement: 'استبدال المنتج',
  refund: 'استرجاع المبلغ',
};

const MS_PER_DAY = 86_400_000;

/** Seller-side: warranty claimed by a new buyer, no longer owned here.
 *  Distinct from `transferred` (recipient copy, still owned). Legacy
 *  records without the field are simply not transferred-out. */
export function isTransferredOut(w: Pick<Warranty, 'transferredOut'> | null | undefined): boolean {
  return w?.transferredOut === true;
}

/** Mask a phone for display: 05****5862. Non-phone values pass through. */
export function maskPhone(value?: string | null): string {
  let digits = String(value ?? '').replace(/[^0-9]/g, '');
  if (digits.startsWith('966') && digits.length >= 12) digits = `0${digits.slice(3)}`;
  if (digits.length < 7) return digits ? '****' : '';
  return `${digits.slice(0, 2)}****${digits.slice(-4)}`;
}

/** Mask an email for display/export: h***@example.com. */
export function maskEmail(value?: string | null): string {
  const raw = String(value ?? '').trim();
  const at = raw.indexOf('@');
  if (at <= 0) return raw ? '***' : '';
  return `${raw.slice(0, 1)}***${raw.slice(at)}`;
}

/**
 * Mark seller warranties whose transfer code was claimed by someone
 * else. A record claimed by the current user is their own receipt, not
 * a sale, so it never marks anything. Idempotent; returns the same
 * array reference when nothing changed.
 */
export function markTransferredOut(
  warranties: Warranty[],
  records: PendingTransferRecord[],
  currentUid?: string | null
): Warranty[] {
  const claimed = records.filter(
    (r) =>
      r?.claimed &&
      r.warrantyId &&
      !(currentUid && r.claimedByUid === currentUid) &&
      // A store-issued invoice link is not a consumer transfer: the
      // merchant copy must never become archival «منقولة».
      !(r.warrantySnapshot as { issuedByMerchant?: unknown } | undefined)?.issuedByMerchant
  );
  if (claimed.length === 0) return warranties;
  // Exactly ONE seller card moves per claimed code — the chosen
  // product only. Other products from the same invoice (same invoice
  // number/fingerprint) must stay active with the seller, even if a
  // legacy duplicate id makes several cards share the warrantyId:
  // pick the single best snapshot match (serial, then product/price).
  const chosenIndexByCode = new Map<string, number>();
  for (const rec of claimed) {
    const snap = rec.warrantySnapshot as Partial<Warranty> | undefined;
    let best = -1;
    let bestScore = -1;
    warranties.forEach((w, i) => {
      if (w.id !== rec.warrantyId) return;
      let score = 0;
      if (snap?.serialNumber && w.serialNumber === snap.serialNumber) score += 4;
      if (snap?.product && w.product === snap.product) score += 2;
      if (snap?.price && w.price === snap.price) score += 1;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best >= 0) chosenIndexByCode.set(rec.code, best);
  }
  let changed = false;
  const next = warranties.map((w, i) => {
    const rec = claimed.find((r) => chosenIndexByCode.get(r.code) === i);
    if (!rec) return w;
    const patch: Partial<Warranty> = {
      transferredOut: true,
      transferredOutAt: rec.claimedAt || w.transferredOutAt,
      transferredToName: rec.claimedBy || w.transferredToName,
      transferReference: rec.code || w.transferReference,
    };
    if (
      w.transferredOut === true &&
      w.transferredOutAt === patch.transferredOutAt &&
      w.transferredToName === patch.transferredToName &&
      w.transferReference === patch.transferReference
    ) return w;
    changed = true;
    return { ...w, ...patch };
  });
  return changed ? next : warranties;
}

export function parseISODateUTC(dateStr?: string | null): Date {
  const safeStr = typeof dateStr === 'string' ? dateStr.trim() : '';
  if (!safeStr) {
    return new Date(Date.UTC(2026, 0, 1));
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(safeStr);
  if (!match) {
    const fallback = new Date(safeStr);
    if (Number.isNaN(fallback.getTime())) {
      return new Date(Date.UTC(2026, 0, 1));
    }
    return new Date(
      Date.UTC(fallback.getUTCFullYear(), fallback.getUTCMonth(), fallback.getUTCDate())
    );
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function toISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISODate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTomorrowISODate(now: Date = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return getTodayISODate(next);
}

/**
 * Adds months without overflowing month-end dates (e.g. Jan 31 + 1 month => Feb 28/29).
 */
export function addMonthsClamped(dateStr: string, months: number): Date {
  const base = parseISODateUTC(dateStr);
  const safeMonths = Number.isFinite(months) ? Math.trunc(months) : 0;
  const totalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() + safeMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(base.getUTCDate(), maxDay);
  return new Date(Date.UTC(targetYear, targetMonth, clampedDay));
}

export function daysBetweenUTC(first: Date, second: Date): number {
  const startMs = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate());
  const endMs = Date.UTC(second.getUTCFullYear(), second.getUTCMonth(), second.getUTCDate());
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

export function getWarrantyStatus(
  warranty: Pick<Warranty, 'purchase' | 'months' | 'warrantyDays'>,
  warningThresholdDays = 30,
  referenceDate?: Date
): WarrantyStatusInfo {
  const nowUTC = referenceDate
    ? new Date(
        Date.UTC(
          referenceDate.getUTCFullYear(),
          referenceDate.getUTCMonth(),
          referenceDate.getUTCDate()
        )
      )
    : parseISODateUTC(getTodayISODate());

  const safePurchase = typeof warranty?.purchase === 'string' ? warranty.purchase : '';
  const safeMonths =
    typeof warranty?.months === 'number' && Number.isFinite(warranty.months)
      ? warranty.months
      : Number(warranty?.months) || 12;
  const start = parseISODateUTC(safePurchase);
  const safeDays = typeof warranty?.warrantyDays === 'number' && warranty.warrantyDays > 0 ? Math.trunc(warranty.warrantyDays) : 0;
  const end = safeDays > 0 ? new Date(start.getTime() + safeDays * MS_PER_DAY) : addMonthsClamped(safePurchase, safeMonths);
  const totalDays = Math.max(1, daysBetweenUTC(start, end));
  const rawRemain = daysBetweenUTC(nowUTC, end);
  const elapsedDays = Math.max(0, Math.min(totalDays, daysBetweenUTC(start, nowUTC)));
  const progress = Math.max(0, Math.min(100, Math.round((elapsedDays / totalDays) * 100)));

  if (rawRemain < 0) {
    return {
      key: 'expired',
      label: 'منتهي',
      remainDays: rawRemain,
      elapsedDays: totalDays,
      totalDays,
      endDate: end,
      endDateIso: toISODateUTC(end),
      progress: 100,
    };
  }

  if (rawRemain <= warningThresholdDays) {
    return {
      key: 'warning',
      label: 'ينتهي قريباً',
      remainDays: rawRemain,
      elapsedDays,
      totalDays,
      endDate: end,
      endDateIso: toISODateUTC(end),
      progress,
    };
  }

  return {
    key: 'active',
    label: 'نشط',
    remainDays: rawRemain,
    elapsedDays,
    totalDays,
    endDate: end,
    endDateIso: toISODateUTC(end),
    progress,
  };
}

/**
 * Calculates the 7-day Saudi consumer exchange & return window from purchase date.
 */
export function getReturnWindowStatus(
  warranty: Pick<Warranty, 'purchase' | 'returnReminderEnabled'>,
  referenceDate?: Date
): ReturnWindowInfo {
  const nowUTC = referenceDate
    ? new Date(
        Date.UTC(
          referenceDate.getUTCFullYear(),
          referenceDate.getUTCMonth(),
          referenceDate.getUTCDate()
        )
      )
    : parseISODateUTC(getTodayISODate());

  const start = parseISODateUTC(warranty.purchase);
  const end = new Date(start.getTime() + 7 * MS_PER_DAY);
  const remainDays = daysBetweenUTC(nowUTC, end);
  const active = Boolean(warranty.returnReminderEnabled) && remainDays >= 0 && remainDays <= 7;

  return {
    active,
    remainDays,
    endDate: end,
    endDateIso: toISODateUTC(end),
  };
}

export function formatRemainingText(status: WarrantyStatusInfo): string {
  if (status.key === 'expired') {
    const ago = Math.abs(status.remainDays);
    if (ago === 0) return 'انتهى اليوم';
    if (ago === 1) return 'منتهي منذ يوم';
    if (ago === 2) return 'منتهي منذ يومين';
    if (ago <= 10) return `منتهي منذ ${ago} أيام`;
    return `منتهي منذ ${ago} يوماً`;
  }
  if (status.remainDays === 0) return 'ينتهي اليوم';
  if (status.remainDays === 1) return 'متبقي يوم واحد';
  if (status.remainDays === 2) return 'متبقي يومان';
  if (status.remainDays <= 10) return `متبقي ${status.remainDays} أيام`;
  return `متبقي ${status.remainDays} يوماً`;
}

/**
 * Coerce any stored date value (ISO string, Date, epoch ms, or a
 * Firestore Timestamp-like {seconds}/{toDate()}) to a valid Date, or
 * null when missing/invalid. Legacy cloud/local records may lack a
 * date field entirely; formatting must never crash the page
 * (Hassan, 2026-12-29: undefined.toLocaleDateString).
 */
export function coerceStoredDate(dateInput: unknown): Date | null {
  if (dateInput === null || dateInput === undefined || dateInput === '') return null;
  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  }
  if (typeof dateInput === 'number' && Number.isFinite(dateInput)) {
    const d = new Date(dateInput);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return parseISODateUTC(trimmed);
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof dateInput === 'object') {
    const v = dateInput as { toDate?: unknown; seconds?: unknown; _seconds?: unknown };
    if (typeof v.toDate === 'function') {
      try {
        const d = (v.toDate as () => Date)();
        return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
      } catch { return null; }
    }
    const seconds = typeof v.seconds === 'number' ? v.seconds
      : typeof v._seconds === 'number' ? v._seconds : null;
    if (seconds !== null && Number.isFinite(seconds)) return new Date(seconds * 1000);
  }
  return null;
}

export function formatArabicDate(dateInput: unknown): string {
  const date = coerceStoredDate(dateInput);
  if (!date) return '—';
  return date.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatSAR(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric) || numeric <= 0) return '—';
  return `${numeric.toLocaleString('en-US', {
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} ر.س`;
}

export function formatDurationDaysArabic(days: number): string {
  const d = Math.trunc(days);
  if (d === 1) return 'يوم واحد';
  if (d === 2) return 'يومان';
  if (d >= 3 && d <= 10) return `${d} أيام`;
  return `${d} يوماً`;
}

/** Duration label honoring a days-based warranty (يوم واحد/أيام) over months. */
export function formatWarrantyDurationArabic(
  w: Pick<Warranty, 'months' | 'warrantyDays'> | null | undefined
): string {
  const days = typeof w?.warrantyDays === 'number' && w.warrantyDays > 0 ? Math.trunc(w.warrantyDays) : 0;
  if (days > 0) return formatDurationDaysArabic(days);
  return formatDurationArabic(Number(w?.months) || 0);
}

export function formatDurationArabic(months: number): string {
  if (months === 1) return 'شهر واحد';
  if (months === 2) return 'شهران';
  if (months >= 3 && months <= 10) return `${months} أشهر`;
  if (months === 12) return 'سنة واحدة (12 شهراً)';
  if (months === 24) return 'سنتان (24 شهراً)';
  if (months === 36) return '3 سنوات (36 شهراً)';
  return `${months} شهراً`;
}

/** Whole calendar months + leftover days between two UTC dates. */
function monthsAndDaysBetween(from: Date, to: Date): { months: number; days: number } {
  if (to.getTime() <= from.getTime()) return { months: 0, days: 0 };
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  let anchor = addMonthsClamped(toISODateUTC(from), months);
  if (anchor.getTime() > to.getTime()) {
    months -= 1;
    anchor = addMonthsClamped(toISODateUTC(from), months);
  }
  return { months, days: daysBetweenUTC(anchor, to) };
}

function formatMonthsDaysArabic(months: number, days: number): string {
  const parts: string[] = [];
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 1 && remMonths === 6) parts.push('سنة ونصف');
  else if (years === 2 && remMonths === 6) parts.push('سنتان ونصف');
  else {
    if (years === 1) parts.push('سنة واحدة');
    else if (years === 2) parts.push('سنتان');
    else if (years > 2) parts.push(`${years} سنوات`);
    if (remMonths === 1) parts.push('شهر واحد');
    else if (remMonths === 2) parts.push('شهران');
    else if (remMonths > 2) parts.push(`${remMonths} أشهر`);
  }
  if (days > 0 && months < 12) parts.push(formatDurationDaysArabic(days));
  else if (days > 0) parts.push(`${days} يوماً`);
  return parts.length ? parts.join(' و') : 'أقل من يوم';
}

function formatMonthsDaysEnglish(months: number, days: number): string {
  const parts: string[] = [];
  if (months > 0) parts.push(months === 1 ? '1 month' : `${months} months`);
  if (days > 0) parts.push(days === 1 ? '1 day' : `${days} days`);
  return parts.length ? parts.join(' ') : 'under a day';
}

export interface WarrantyUsageInfo {
  totalLabel: string;
  usedLabel: string;
  remainingLabel: string;
  expired: boolean;
  endDateIso: string;
}

/**
 * Used vs remaining warranty time measured from the ORIGINAL purchase
 * date — transferring to a new buyer never restarts the clock
 * (Hassan: bought 6 months ago, 2-year warranty => 18 months left).
 */
export function getWarrantyUsage(
  warranty: Pick<Warranty, 'purchase' | 'months' | 'warrantyDays'>,
  lang: 'ar' | 'en' = 'ar',
  referenceDate?: Date
): WarrantyUsageInfo {
  const status = getWarrantyStatus(warranty, 30, referenceDate);
  const start = parseISODateUTC(warranty.purchase);
  const now = referenceDate
    ? new Date(Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate()))
    : parseISODateUTC(getTodayISODate());
  const fmt = lang === 'ar' ? formatMonthsDaysArabic : formatMonthsDaysEnglish;
  const used = monthsAndDaysBetween(start, now.getTime() > status.endDate.getTime() ? status.endDate : now);
  const remaining = monthsAndDaysBetween(now, status.endDate);
  const totalLabel = lang === 'ar'
    ? formatWarrantyDurationArabic(warranty)
    : (warranty.warrantyDays && warranty.warrantyDays > 0
        ? `${Math.trunc(warranty.warrantyDays)} days`
        : `${Number(warranty.months) || 0} months`);
  return {
    totalLabel,
    usedLabel: fmt(used.months, used.days),
    remainingLabel: status.key === 'expired'
      ? (lang === 'ar' ? 'منتهي — لا متبقي' : 'expired — none left')
      : fmt(remaining.months, remaining.days),
    expired: status.key === 'expired',
    endDateIso: status.endDateIso,
  };
}

/** One clear line: total · used · remaining (never a restarted total). */
export function formatWarrantyUsage(
  warranty: Pick<Warranty, 'purchase' | 'months' | 'warrantyDays'>,
  lang: 'ar' | 'en' = 'ar',
  referenceDate?: Date
): string {
  const u = getWarrantyUsage(warranty, lang, referenceDate);
  return lang === 'ar'
    ? `المدة الكلية: ${u.totalLabel} · المستخدَم: ${u.usedLabel} · المتبقي: ${u.remainingLabel}`
    : `Total: ${u.totalLabel} · Used: ${u.usedLabel} · Remaining: ${u.remainingLabel}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function filterAndSortWarranties(
  warranties: Warranty[],
  options: {
    query?: string;
    status?: WarrantyFilterKey | 'all';
    category?: WarrantyCategory | 'all';
    sort?: WarrantySortKey;
    warningThresholdDays?: number;
    referenceDate?: Date;
  }
): Warranty[] {
  const {
    query = '',
    status = 'all',
    category = 'all',
    sort = 'expiry_asc',
    warningThresholdDays = 30,
    referenceDate,
  } = options;

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = warranties.filter((w) => {
    if (category !== 'all' && w.category !== category) return false;
    if (status === 'transferred') {
      if (!isTransferredOut(w)) return false;
    } else if (status !== 'all') {
      // Transferred-out warranties live only in their own tab.
      if (isTransferredOut(w)) return false;
      const st = getWarrantyStatus(w, warningThresholdDays, referenceDate);
      if (st.key !== status) return false;
    }
    if (normalizedQuery) {
      const haystack = `${w.product} ${w.brand} ${w.store} ${w.branch ?? ''} ${w.invoice} ${w.serialNumber ?? ''} ${w.category}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'expiry_asc': {
        const stA = getWarrantyStatus(a, warningThresholdDays, referenceDate);
        const stB = getWarrantyStatus(b, warningThresholdDays, referenceDate);
        const expiredA = stA.key === 'expired';
        const expiredB = stB.key === 'expired';
        if (expiredA !== expiredB) return expiredA ? 1 : -1;
        return stA.remainDays - stB.remainDays;
      }
      case 'purchase_desc':
        return parseISODateUTC(b?.purchase).getTime() - parseISODateUTC(a?.purchase).getTime();
      case 'price_desc': {
        const pA = Number.parseFloat(a?.price ?? '') || 0;
        const pB = Number.parseFloat(b?.price ?? '') || 0;
        return pB - pA;
      }
      case 'name_asc':
        return (a?.product ?? '').localeCompare(b?.product ?? '', 'ar');
      default:
        return 0;
    }
  });
}

export function computeDashboardStats(
  warranties: Warranty[],
  warningThresholdDays = 30,
  referenceDate?: Date
): DashboardStats {
  let transferred = 0;
  let active = 0;
  let warning = 0;
  let expired = 0;
  let totalProtectedValue = 0;
  let totalPortfolioValue = 0;

  const categoryMap = new Map<WarrantyCategory, { count: number; value: number }>();

  let countedTotal = 0;
  for (const w of warranties) {
    if (w.consumerAcceptanceStatus === 'rejected') continue;
    countedTotal += 1;
    if (isTransferredOut(w)) {
      // Sold on: archival only. Never counts as active/warning/expired
      // and its value leaves the seller's totals.
      transferred += 1;
      continue;
    }
    const st = getWarrantyStatus(w, warningThresholdDays, referenceDate);
    const val = Number.parseFloat(w.price);
    const numericVal = Number.isFinite(val) && val > 0 ? val : 0;
    totalPortfolioValue += numericVal;

    if (w.consumerAcceptanceStatus !== 'pending_acceptance') {
      if (st.key === 'active') {
        active += 1;
        totalProtectedValue += numericVal;
      } else if (st.key === 'warning') {
        warning += 1;
        totalProtectedValue += numericVal;
      } else {
        expired += 1;
      }
    }

    const prev = categoryMap.get(w.category) ?? { count: 0, value: 0 };
    categoryMap.set(w.category, {
      count: prev.count + 1,
      value: prev.value + numericVal,
    });
  }

  const total = countedTotal;
  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, info]) => ({
      category,
      count: info.count,
      value: info.value,
      percentage: total > 0 ? Math.round((info.count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  return {
    total,
    transferred,
    active,
    warning,
    expired,
    totalProtectedValue,
    totalPortfolioValue,
    categoryBreakdown,
  };
}

export function validateWarrantyForm(values: WarrantyFormValues): WarrantyFormErrors {
  const errors: WarrantyFormErrors = {};

  if (!values.product.trim()) errors.product = 'يرجى إدخال اسم المنتج';
  if (!values.brand.trim()) errors.brand = 'يرجى إدخال العلامة التجارية';
  if (!values.store.trim()) errors.store = 'يرجى إدخال اسم المتجر أو الوكيل';
  if (!values.purchase.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(values.purchase.trim())) {
    errors.purchase = 'يرجى تحديد تاريخ شراء صحيح';
  }

  if (values.durationUnit === 'days') {
    const days = Number(values.days);
    if (!values.days?.trim() || !Number.isInteger(days) || days < 1 || days > 3650) {
      errors.days = 'مدة الضمان يجب أن تكون بين 1 و 3650 يوماً';
    }
  } else {
    const months = Number(values.months);
    if (!values.months.trim() || !Number.isInteger(months) || months < 1 || months > 240) {
      errors.months = 'مدة الضمان يجب أن تكون بين 1 و 240 شهراً';
    }
  }

  if (values.price.trim()) {
    const price = Number(values.price);
    if (!Number.isFinite(price) || price < 0) {
      errors.price = 'يرجى إدخال قيمة شراء صحيحة';
    }
  }

  return errors;
}

export function generateClaimRef(existingClaims: Claim[], year = new Date().getFullYear()): string {
  const prefix = `CLM-${year}-`;
  let maxNum = 100;
  for (const c of existingClaims) {
    if (c.refNumber.startsWith(prefix)) {
      const n = Number.parseInt(c.refNumber.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function escapeCSVField(value: string | number | undefined | null): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildWarrantiesCSV(
  warranties: Warranty[],
  warningThresholdDays = 30,
  referenceDate?: Date
): string {
  const headers = [
    'المنتج',
    'العلامة التجارية',
    'المتجر',
    'الفرع',
    'رقم الفاتورة',
    'الرقم التسلسلي',
    'التصنيف',
    'تاريخ الشراء',
    'مدة الضمان',
    'تاريخ الانتهاء',
    'الحالة',
    'تذكير الاستبدال 7 أيام',
    'القيمة (ر.س)',
    'ملاحظات',
  ];

  const rows = warranties.map((w) => {
    const status = getWarrantyStatus(w, warningThresholdDays, referenceDate);
    return [
      w.product,
      w.brand,
      w.store,
      w.branch ?? '',
      w.invoice,
      w.serialNumber ?? '',
      w.category,
      w.purchase,
      formatWarrantyDurationArabic(w),
      status.endDateIso,
      status.label,
      w.returnReminderEnabled ? 'مفعل' : 'غير مفعل',
      w.price,
      w.notes,
    ]
      .map(escapeCSVField)
      .join(',');
  });

  return `\uFEFF${[headers.map(escapeCSVField).join(','), ...rows].join('\r\n')}`;
}
