'use strict';

// استخراج حقول بسيطة من نص فاتورة (نتيجة OCR) بتعبيرات منتظمة حذرة.
// دوال نقية بلا أي اعتماديات، حتى يسهل اختبارها محلياً بـ node مباشرة.
// كل حقل قد يكون null إن لم يُعثر عليه بثقة معقولة — العميل يراجع ويعدّل.

/** تحويل الأرقام العربية (٠١٢٣٤٥٦٧٨٩) والفارسية (۰۱۲۳۴۵۶۷۸۹) إلى لاتينية،
 *  وتوحيد الفواصل العشرية/الألوف العربية. */
function normalizeDigits(text) {
  return String(text || '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.') // فاصلة عشرية عربية
    .replace(/٬/g, ','); // فاصلة ألوف عربية
}

/** الرقم الضريبي السعودي: 15 رقماً، يبدأ وينتهي عادة بـ 3. */
function extractVatNumber(text) {
  const t = normalizeDigits(text);
  // الأفضل: 15 رقماً يبدأ وينتهي بـ 3 وليس جزءاً من رقم أطول.
  let m = t.match(/(?<!\d)3\d{13}3(?!\d)/);
  if (m) return m[0];
  // بديل: أي 15 رقماً متتالية (قد تكون مكتوبة بمسافات/شرطات في الفاتورة).
  m = t.match(/(?<!\d)\d{15}(?!\d)/);
  if (m) return m[0];
  const spaced = t.match(/(?<!\d)(?:\d[ -]?){14}\d(?!\d)/);
  if (spaced) {
    const digits = spaced[0].replace(/\D/g, '');
    if (digits.length === 15) return digits;
  }
  return null;
}

/** تاريخ الفاتورة بصيغة YYYY-MM-DD، أو null.
 *  يدعم: 2026-12-27 و 27/12/2026 و 27-12-2026 و 27.12.2026
 *  عند الغموض نفترض يوم/شهر (الشائع في السعودية)،
 *  إلا إذا استحال ذلك (أحد الطرفين > 12) فنبدّل. */
function extractDate(text) {
  const t = normalizeDigits(text);

  const valid = (y, mo, d) =>
    y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
  const fmt = (y, mo, d) =>
    `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  // ISO: YYYY-MM-DD أو YYYY/MM/DD
  let m = t.match(/(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  if (m) {
    const [, y, mo, d] = m.map(Number);
    if (valid(y, mo, d)) return fmt(y, mo, d);
  }

  // DD/MM/YYYY وما يشبهها
  m = t.match(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})(?!\d)/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    if (a > 12 && b <= 12 && valid(y, b, a)) return fmt(y, b, a); // يوم/شهر
    if (b > 12 && a <= 12 && valid(y, a, b)) return fmt(y, a, b); // شهر/يوم
    if (valid(y, b, a)) return fmt(y, b, a); // غامض: نفترض يوم/شهر
  }

  return null;
}

// أرقام مبالغ: 1,234.56 أو 1234.56 أو 1234 أو 1234,56
const MONEY_RE = /(?<!\d)\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?(?!\d)|(?<!\d)\d+\.\d{1,2}(?!\d)|(?<!\d)\d+,\d{2}(?!\d)|(?<!\d)\d+(?!\d)/g;

function parseMoney(raw) {
  let s = String(raw).trim();
  // 1234,56 (فاصلة عشرية) مقابل 1,234 (فاصلة ألوف)
  if (/^\d+,\d{2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n >= 10000000) return null;
  return Math.round(n * 100) / 100;
}

function moneyInLine(line) {
  const found = [];
  for (const m of line.matchAll(MONEY_RE)) {
    const v = parseMoney(m[0]);
    if (v !== null) found.push(v);
  }
  return found;
}

/** المبلغ الإجمالي: نفضّل سطراً فيه كلمة إجمالي/المجموع/Total،
 *  ونتجنّب سطور الضريبة والمبلغ قبل الضريبة،
 *  وإلا نأخذ أكبر مبلغ عشري في النص كتخمين أخير. */
function extractTotalAmount(text) {
  const t = normalizeDigits(text);
  const lines = t.split(/\r?\n/);

  const totalKeyword =
    /(الإجمالي|إجمالي|المجموع|مجموع|المبلغ\s*المستحق|المستحق|grand\s*total|total\s*(due|amount)?|amount\s*due|net\s*total)/i;
  const taxOnlyLine = /(ضريبة|vat|tax)/i;
  const beforeTax = /(قبل\s*الضريبة|غير\s*شامل|excl|before\s*tax|sub\s*-?\s*total)/i;

  // 1) سطر إجمالي صريح (وليس سطر ضريبة/قبل الضريبة) وفيه مبلغ.
  //    نأخذ آخر سطر مطابق عادةً لأنه الإجمالي النهائي أسفل الفاتورة.
  let candidate = null;
  for (const line of lines) {
    if (!totalKeyword.test(line)) continue;
    if (beforeTax.test(line)) continue;
    if (taxOnlyLine.test(line) && !/(شامل|incl|total)/i.test(line)) continue;
    const amounts = moneyInLine(line).filter((v) => v >= 1);
    if (amounts.length) candidate = amounts[amounts.length - 1];
  }
  if (candidate !== null) return candidate;

  // 2) مبلغ بجانب عملة (ر.س / SAR / ريال).
  const currencyAmounts = [];
  for (const line of lines) {
    if (/(ر\.?\s*س|SAR|ريال)/i.test(line) && !taxOnlyLine.test(line)) {
      currencyAmounts.push(...moneyInLine(line).filter((v) => v >= 1));
    }
  }
  if (currencyAmounts.length) return Math.max(...currencyAmounts);

  // 3) تخمين أخير: أكبر مبلغ فيه كسور عشرية (يستبعد أرقام الهواتف/الفواتير).
  const decimals = [];
  for (const m of t.matchAll(/(?<!\d)\d{1,3}(?:,\d{3})*\.\d{2}(?!\d)|(?<!\d)\d+\.\d{2}(?!\d)/g)) {
    const v = parseMoney(m[0]);
    if (v !== null && v >= 1) decimals.push(v);
  }
  if (decimals.length) return Math.max(...decimals);

  return null;
}

/**
 * @param {string} text نص OCR الخام
 * @returns {{totalAmount: number|null, vatNumber: string|null,
 *            date: string|null, currency: string|null}}
 */
function extractLabeled(lines, re) {
  for (const line of lines) {
    const m = line.match(re);
    if (m && m[1] && m[1].trim().length >= 2) return m[1].trim().slice(0, 120);
  }
  return null;
}

function extractInvoiceFields(text) {
  const t = normalizeDigits(text);
  const lines = t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let months = null;
  for (const line of lines) {
    if (/ضمان/.test(line) && /سنتين|سنتان/.test(line)) { months = 24; break; }
    const y = line.match(/(?:ضمان|warranty)[^\n]{0,30}?(\d{1,2})\s*(?:سنوات|سنة|سنين|years?|yrs?)/i);
    const mo = line.match(/(?:ضمان|warranty)[^\n]{0,30}?(\d{1,3})\s*(?:شهراً|شهرا|شهر|أشهر|اشهر|months?)/i);
    if (y) { months = Number(y[1]) * 12; break; }
    if (mo) { months = Number(mo[1]); break; }
  }
  if (months !== null && (months < 1 || months > 240)) months = null;
  const invoice = extractLabeled(lines, /(?:رقم\s*الفاتورة|فاتورة\s*رقم|invoice\s*(?:no\.?|number|#)?)\s*[:：#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{2,})/i);
  return {
    totalAmount: extractTotalAmount(t),
    vatNumber: extractVatNumber(t),
    date: extractDate(t),
    currency: /(ر\.?\s*س|SAR|ريال)/i.test(t) ? 'SAR' : null,
    invoice: invoice && !/^\d{15}$/.test(invoice) ? invoice : null,
    product: extractLabeled(lines, /(?:اسم\s*المنتج|المنتج|الصنف|product|item)\s*[:：]\s*(.+)$/i),
    storeName: extractLabeled(lines, /(?:اسم\s*المتجر|المتجر|البائع|store|seller)\s*[:：]\s*(.+)$/i),
    months,
  };
}

module.exports = {
  normalizeDigits,
  extractVatNumber,
  extractDate,
  extractTotalAmount,
  extractInvoiceFields,
};
