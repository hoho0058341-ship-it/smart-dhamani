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

// Latin words that legitimately appear in Saudi store names. Any other
// standalone Latin token merged into an Arabic store name is OCR noise
// (e.g. "hod", "test" read from a logo or watermark) and is dropped —
// the remaining Arabic name is kept as printed, never invented.
const KNOWN_STORE_LATIN = new Set([
  'extra', 'jarir', 'panda', 'danube', 'carrefour', 'ikea', 'apple',
  'samsung', 'lg', 'sony', 'huawei', 'xiaomi', 'honor', 'hp', 'dell',
  'lenovo', 'bosch', 'philips', 'panasonic', 'toshiba', 'midea', 'gree',
  'tcl', 'nikai', 'dansat', 'anker', 'toyota', 'hyundai', 'kia', 'nissan',
  'ford', 'mg', 'denso', 'ngk', 'acdelco', 'store', 'shop', 'market',
  'hypermarket', 'supermarket', 'electronics', 'center', 'centre',
  'group', 'company', 'trading', 'auto', 'parts', 'mobile', 'phones',
]);

export function cleanStoreName(value: string): string {
  const name = cleanValue(value);
  if (!/[؀-ۿ]/.test(name)) return name; // purely Latin name: keep as read
  const kept = name.split(/\s+/).filter((token) => {
    if (!/^[A-Za-z][A-Za-z&.'-]*$/.test(token)) return true;
    return KNOWN_STORE_LATIN.has(token.toLowerCase().replace(/[^a-z]/g, ''));
  });
  const cleaned = kept.join(' ').replace(/\s{2,}/g, ' ').trim();
  return cleaned.length >= 2 ? cleaned : name;
}

function amountsIn(line: string): number[] {
  return [...line.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d+/g)]
    .map((m) => Number(m[0].replace(/,/g, '')))
    .filter((n) => n >= 1);
}

export function extractOcrFields(rawText: string): OcrExtractedFields {
  const text = normalizeDigits(rawText || '');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: OcrExtractedFields = {};

  const vat = text.match(/(?<!\d)3\d{13}3(?!\d)/);
  if (vat) out.vatNumber = vat[0];

  // Total: the «الإجمالي شامل الضريبة» line specifically — never the
  // first amount on the page, a subtotal, or a before-VAT figure. The
  // amount may sit on the next line when the label line carries none.
  const totalFrom = (pattern: RegExp): string | undefined => {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!pattern.test(line)) continue;
      if (/قبل\s*الضريبة|غير\s*شامل|بدون\s*الضريبة|sub\s*total|before\s*vat/i.test(line)) continue;
      const here = amountsIn(line);
      if (here.length) return formatAmountEn(here[here.length - 1]);
      const next = i + 1 < lines.length ? amountsIn(lines[i + 1]) : [];
      if (next.length && !/(ضريبة|vat|خصم|discount)/i.test(lines[i + 1])) {
        return formatAmountEn(next[next.length - 1]);
      }
    }
    return undefined;
  };
  out.totalAmount =
    totalFrom(/الإجمالي\s*شامل\s*الضريبة|شامل\s*الضريبة|grand\s*total|total\s*(?:incl|including|due)/i) ??
    totalFrom(/الإجمالي|إجمالي|المجموع\s*الكلي|total\s*amount/i);
  if (!out.totalAmount) delete out.totalAmount;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!/(ضريبة\s*القيمة\s*المضافة|vat\s*amount)/i.test(line)) continue;
    if (/(الإجمالي|شامل)/.test(line)) continue;
    const here = amountsIn(line).filter((n) => n > 0);
    const next = here.length || i + 1 >= lines.length ? [] : amountsIn(lines[i + 1]);
    const pick = here.length ? here : next;
    if (pick.length) {
      out.vatAmount = formatAmountEn(pick[pick.length - 1]);
      break;
    }
  }

  for (const line of lines) {
    if (!out.invoice) {
      const m = line.match(/(?:رقم\s*الفاتورة|فاتورة\s*رقم|invoice\s*(?:no\.?|number|#)?)\s*[:：#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{2,})/i);
      if (m && !/^\d{15}$/.test(m[1])) out.invoice = m[1];
    }
    if (!out.product) {
      const m = line.match(/(?:اسم\s*المنتج|المنتج|الصنف|product|item)\s*[:：]\s*(.+)$/i);
      if (m && cleanValue(m[1]).length >= 2) out.product = cleanValue(m[1]);
    }
    if (!out.store) {
      const m = line.match(/(?:اسم\s*المتجر|المتجر|البائع|store|seller)\s*[:：]\s*(.+)$/i);
      if (m && cleanValue(m[1]).length >= 2) out.store = cleanStoreName(m[1]);
    }
    if (!out.brand) {
      const m = line.match(/(?:العلامة\s*التجارية|الماركة|brand)\s*[:：]\s*(.+)$/i);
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
      out.store = cleanStoreName(line.replace(/^.*?(متجر|محل|شركة|مؤسسة)/, '$1'));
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
  // Standalone IMEI: 15 digits that is not a Saudi VAT number (3...3).
  if (!out.serialNumber) {
    const imei = text.match(/(?<!\d)(\d{15})(?!\d)/);
    if (imei && !/^3\d{13}3$/.test(imei[1])) out.serialNumber = imei[1];
  }
  return out;
}
