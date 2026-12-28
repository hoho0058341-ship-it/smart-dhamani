/**
 * Conservative field extraction from OCR invoice text. Only values that
 * are actually present in the text are returned — nothing is invented.
 * Used by the on-device OCR reader; fields it cannot find stay manual.
 */
export interface OcrExtractedFields {
  invoice?: string;
  product?: string;
  brand?: string;
  serialNumber?: string;
  months?: string;
  store?: string;
  vatNumber?: string;
  totalAmount?: string;
  vatAmount?: string;
  date?: string;
}

export function normalizeDigits(text: string): string {
  return String(text || '')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

/** English digits, exactly two decimals: 1150.00 (never ١١٥٠،٠٠). */
export function formatAmountEn(value?: string | number | null): string {
  if (value == null || value === '') return '';
  const n = Number(normalizeDigits(String(value)).replace(/,/g, ''));
  return Number.isFinite(n) ? n.toFixed(2) : '';
}

function cleanValue(v: string): string {
  return v.replace(/^[:：\-–\s]+/, '').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
}

export function extractOcrFields(rawText: string): OcrExtractedFields {
  const text = normalizeDigits(rawText || '');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: OcrExtractedFields = {};

  const vat = text.match(/(?<!\d)3\d{13}3(?!\d)/);
  if (vat) out.vatNumber = vat[0];

  for (const line of lines) {
    if (!out.invoice) {
      const m = line.match(/(?:رقم\s*الفاتورة|فاتورة\s*رقم|رقم\s*المستند|invoice\s*(?:no\.?|number|#)?|inv\.?\s*(?:no\.?|#))\s*[:：#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{2,})/i);
      if (m && !/^\d{15}$/.test(m[1])) out.invoice = m[1];
    }
    if (!out.product) {
      const m = line.match(/(?:اسم\s*المنتج|المنتج|الصنف|البيان|الوصف|product|item|description)\s*[:：]\s*(.+)$/i);
      if (m && cleanValue(m[1]).length >= 2) out.product = cleanValue(m[1]);
    }
    if (!out.store) {
      const m = line.match(/(?:اسم\s*المتجر|المتجر|البائع|store|seller)\s*[:：]\s*(.+)$/i);
      if (m && cleanValue(m[1]).length >= 2) out.store = cleanValue(m[1]);
    }
    if (!out.brand) {
      const m = line.match(/(?:العلامة\s*التجارية|الماركة|الصانع|brand|manufacturer)\s*[:：]\s*(.+)$/i);
      if (m && cleanValue(m[1]).length >= 2) out.brand = cleanValue(m[1]);
    }
    if (!out.serialNumber) {
      const m = line.match(/(?:الرقم\s*التسلسلي|رقم\s*تسلسلي|serial(?:\s*(?:no\.?|number))?|s\s*\/\s*n|imei)\s*[:：#]?\s*([A-Za-z0-9][A-Za-z0-9\-]{5,})/i);
      if (m && !/^\d{15}$/.test(m[1]) || (m && /imei/i.test(line))) out.serialNumber = m[1];
    }
    if (!out.months) {
      const years = line.match(/(?:ضمان|warranty)[^\n]{0,30}?(\d{1,2})\s*(?:سنوات|سنة|سنين|years?|yrs?)/i);
      const months = line.match(/(?:ضمان|warranty)[^\n]{0,30}?(\d{1,3})\s*(?:شهراً|شهرا|شهر|أشهر|اشهر|months?)/i);
      if (/سنتين|سنتان/.test(line) && /ضمان/.test(line)) out.months = '24';
      else if (/ضمان/.test(line) && /(?:سنة\s*واحدة|سنة(?!\s*\d))/.test(line) && !years) out.months = '12';
      else if (years) out.months = String(Number(years[1]) * 12);
      else if (months) out.months = String(Number(months[1]));
      if (out.months && (Number(out.months) < 1 || Number(out.months) > 240)) delete out.months;
    }
    if (!out.totalAmount && /(الإجمالي|إجمالي|المجموع|المبلغ\s*المستحق|المبلغ\s*الإجمالي|grand\s*total|total\s*due|amount\s*due|net\s*total)/i.test(line) && !/قبل\s*الضريبة/.test(line)) {
      const amounts = [...line.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d+/g)]
        .map((m) => Number(m[0].replace(/,/g, '')))
        .filter((n) => n >= 1);
      if (amounts.length) out.totalAmount = formatAmountEn(amounts[amounts.length - 1]);
    }
    if (!out.vatAmount && /(ضريبة\s*القيمة\s*المضافة|قيمة\s*الضريبة|مبلغ\s*الضريبة|vat\s*amount|tax\s*amount)/i.test(line) && !/(الإجمالي|شامل)/.test(line)) {
      const amounts = [...line.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2}/g)]
        .map((m) => Number(m[0].replace(/,/g, '')))
        .filter((n) => n > 0);
      if (amounts.length) out.vatAmount = formatAmountEn(amounts[amounts.length - 1]);
    }
    if (!out.date) {
      const iso = line.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
      const dmy = line.match(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})(?!\d)/);
      if (iso) out.date = `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
      else if (dmy && Number(dmy[1]) <= 31 && Number(dmy[2]) <= 12) {
        out.date = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      }
    }
    // Unlabelled but unambiguous lines, e.g. "سماعات لاسلكية - ضمان سنتين"
    // and a store line naming itself (متجر/محل/شركة/مؤسسة).
    if (!out.product) {
      const m = line.match(/^(.{2,60}?)\s*[-–—]\s*ضمان/);
      if (m && !/(فاتورة|إجمالي|ضريبة)/.test(m[1])) out.product = cleanValue(m[1]);
    }
    if (!out.store && /(متجر|محل|شركة|مؤسسة)/.test(line) && !/(فاتورة|ضريبة|إجمالي)/.test(line) && line.length <= 60) {
      out.store = cleanValue(line.replace(/^.*?(متجر|محل|شركة|مؤسسة)/, '$1'));
    }
  }
  // Known brand names actually printed in the text (never guessed).
  if (!out.brand) {
    const brands: Array<[RegExp, string]> = [
      [/samsung|سامسونج/i, 'Samsung'], [/\blg\b|إل\s*جي/i, 'LG'],
      [/sony|سوني/i, 'Sony'], [/apple|آبل|ابل/i, 'Apple'],
      [/huawei|هواوي/i, 'Huawei'], [/xiaomi|شاومي/i, 'Xiaomi'],
      [/honor|هونر/i, 'HONOR'], [/\bhp\b/i, 'HP'], [/dell/i, 'Dell'],
      [/lenovo|لينوفو/i, 'Lenovo'], [/bosch|بوش/i, 'Bosch'],
      [/philips|فيليبس/i, 'Philips'], [/panasonic|باناسونيك/i, 'Panasonic'],
      [/toshiba|توشيبا/i, 'Toshiba'], [/hitachi|هيتاشي/i, 'Hitachi'],
      [/midea|ميديا/i, 'Midea'], [/gree|جري/i, 'Gree'],
      [/carrier|كاريير/i, 'Carrier'], [/daikin|دايكن/i, 'Daikin'],
      [/haier|هاير/i, 'Haier'], [/hisense|هايسنس/i, 'Hisense'],
      [/tcl/i, 'TCL'], [/nikon|نيكون/i, 'Nikon'], [/canon|كانون/i, 'Canon'],
      [/dyson|دايسون/i, 'Dyson'], [/whirlpool|ويرلبول/i, 'Whirlpool'],
      [/electrolux|إلكترولوكس/i, 'Electrolux'], [/siemens|سيمنس/i, 'Siemens'],
    ];
    for (const [re, name] of brands) {
      if (re.test(text)) { out.brand = name; break; }
    }
  }
  if (!out.invoice) {
    const inv = text.match(/\bINV[-/]?\d{4}[-/]\d{2,}\b|\bINV-\d{3,}\b/i);
    if (inv) out.invoice = inv[0].toUpperCase();
  }
  // Standalone IMEI: 15 digits that is not a Saudi VAT number (3...3).
  if (!out.serialNumber) {
    const imei = text.match(/(?<!\d)(\d{15})(?!\d)/);
    if (imei && !/^3\d{13}3$/.test(imei[1])) out.serialNumber = imei[1];
  }
  return out;
}

/**
 * How invoice-like an OCR reading is. Used to pick the best rotation
 * (upright / sideways / upside-down) when an invoice was photographed
 * horizontally or vertically: sideways text yields almost no fields or
 * invoice keywords, upright text yields many.
 */
export function scoreOcrReading(text: string, fields: OcrExtractedFields): number {
  const fieldCount = Object.values(fields).filter(Boolean).length;
  const keywords = [
    'فاتورة', 'ضمان', 'الإجمالي', 'اجمالي', 'الضريبة', 'الرقم الضريبي',
    'المتجر', 'المنتج', 'المجموع', 'ريال',
    'invoice', 'warranty', 'total', 'vat', 'tax',
  ];
  const lower = (text || '').toLowerCase();
  const keywordHits = keywords.filter((k) => lower.includes(k)).length;
  const arabicLetters = (text.match(/[\u0600-\u06FF]/g) || []).length;
  return fieldCount * 10 + keywordHits * 3 + Math.min(10, Math.floor(arabicLetters / 40));
}

/** A reading this good needs no further rotation attempts. */
export const OCR_GOOD_SCORE = 45;
