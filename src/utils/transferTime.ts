/**
 * Unified transfer timestamps.
 *
 * Storage: full ISO UTC instant (`new Date().toISOString()`), never a
 * date-only string, so sender and recipient hold the exact same moment.
 * Display: always Asia/Riyadh via Intl.DateTimeFormat, in the UI
 * language, with English numerals — identical on every device whatever
 * its own timezone. Legacy date-only or empty values fall back safely:
 * a date-only value shows that date with no invented time.
 */
export function formatTransferDateTime(
  value: unknown,
  lang: 'ar' | 'en' = 'ar'
): string {
  if (value === null || value === undefined || value === '') return '—';
  let date: Date | null = null;
  let dateOnly = false;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    date = new Date(value);
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '—';
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      dateOnly = true;
      date = new Date(`${trimmed}T00:00:00Z`);
    } else {
      date = new Date(trimmed);
    }
  } else if (typeof value === 'object') {
    const v = value as { toDate?: unknown; seconds?: unknown };
    if (typeof v.toDate === 'function') {
      try { date = (v.toDate as () => Date)(); } catch { date = null; }
    } else if (typeof v.seconds === 'number') {
      date = new Date(v.seconds * 1000);
    }
  }
  if (!date || Number.isNaN(date.getTime())) {
    return typeof value === 'string' ? value.slice(0, 64) : '—';
  }
  const locale = lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'Asia/Riyadh',
      weekday: 'long',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      ...(dateOnly
        ? {}
        : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const }),
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' · ');
  }
}
