/**
 * Invoice line-item extraction from OCR text.
 *
 * A ZATCA QR carries only five facts (seller, VAT number, timestamp,
 * total incl. VAT, VAT amount) — never the devices. The devices live in
 * the printed invoice lines, so this parser reads those lines from the
 * on-device OCR text and returns one item per device line. Conservative:
 * a line must carry a price or a known device word, totals/VAT/payment
 * lines are skipped, and nothing is invented.
 */
import { normalizeDigits } from './ocrFields';

export interface OcrLineItem {
  product: string;
  brand?: string;
  quantity: number;
  /** Price of one unit, English digits with two decimals. */
  unitPrice?: string;
  /** Printed line total when present. */
  lineTotal?: string;
}

const MAX_ITEMS = 10;

// Footer / totals / payment / contact lines are never products. This
// blacklist is checked before any priced-line logic, so a footer line
// carrying an amount (Total, Payment, شكاوي والمقترحات…) can never
// become a random extra product card. Contact words (جوال/هاتف) only
// blacklist in a contact context, so «جوال سامسونج» stays a product.
const SKIP_LINE =
  /الإجمالي|إجمالي|المجموع|الضريبة|قبل\s*الضريبة|شامل\s*الضريبة|ضريبة\s*القيمة|قيمة\s*الضريبة|الخصم|خصم|نقداً|نقدا|نقدي|كاش|مدى|شبكة|بطاقة|تحويل|الباقي|المتبقي|المدفوع|الدفع|دفع|شكاوي|شكاوى|مقترحات|تواصل|شكراً|شكرا|\btotal\b|sub\s*total|grand\s*total|\bpayments?\b|\bvat\b|\btax\b|discount|cash|change|paid|balance/i;

const HEADER_LINE =
  /^(?:الصنف|المنتج|اسم\s*المنتج|الوصف|البيان|الكمية|العدد|سعر\s*الوحدة|السعر|المبلغ|item|description|qty|quantity|unit\s*price|price|amount|total)[\s:：|/-]*$/i;

const META_LINE =
  /فاتورة\s*ضريبية|رقم\s*الفاتورة|invoice\s*(?:no|number|#)|الرقم\s*الضريبي|vat\s*(?:no|number|reg)|السجل\s*التجاري|التاريخ|الوقت|date|time|(?:الهاتف|الجوال|هاتف|جوال)\s*[:：]\s*\+?\d|(?:الهاتف|الجوال|هاتف|جوال)\s+(?:\+?9665\d{8}|05\d{8}|0\d{9,10})\b|(?:phone|tel|mobile)\s*[:：]\s*\+?\d|(?:phone|tel|mobile)\s+(?:\+?9665\d{8}|05\d{8}|0\d{9,10})\b|العنوان|address|thank|الرقم\s*التسلسلي|serial|imei|ضمان\s*(?:سنة|سنتين|\d)|warranty\s*\d/i;

/** True when an OCR line is footer/totals/payment/contact, not a product. */
export function isBlacklistedOcrLine(line: string): boolean {
  const text = normalizeDigits(line || '').trim();
  if (!text) return true;
  return SKIP_LINE.test(text) || HEADER_LINE.test(text) || META_LINE.test(text);
}

const DEVICE_WORD =
  /جوال|هاتف|شاشة|تلفزيون|سماعة|سماعات|ثلاجة|فريزر|مكيف|غسالة|نشافة|فرن|ميكرويف|مكنسة|لابتوب|كمبيوتر|تابلت|ساعة\s*ذكية|راوتر|بطارية|شاحن|كابل|كفر|غطاء|فلتر|زيت|إطار|كفرات|مصباح|دينمو|سلف|كمبروسر|رديتر|فحمات|مساعد|مقص|عكس|phone|mobile|iphone|galaxy|tv|television|screen|headphone|earbuds|airpods|fridge|refrigerator|washer|dryer|oven|microwave|laptop|tablet|watch|router|battery|charger|cable|speaker|camera|console|playstation|xbox/i;

const BRANDS: Array<[RegExp, string]> = [
  [/samsung|سامسونج/i, 'Samsung'], [/apple|آبل|ابل|iphone|ايفون|آيفون/i, 'Apple'],
  [/\blg\b|إل\s*جي/i, 'LG'], [/sony|سوني/i, 'Sony'],
  [/huawei|هواوي/i, 'Huawei'], [/xiaomi|شاومي/i, 'Xiaomi'],
  [/honor|هونر/i, 'HONOR'], [/anker|أنكر|انكر/i, 'Anker'],
  [/tcl/i, 'TCL'], [/toshiba|توشيبا/i, 'Toshiba'],
  [/panasonic|باناسونيك/i, 'Panasonic'], [/philips|فيليبس/i, 'Philips'],
  [/midea|ميديا/i, 'Midea'], [/gree|جري/i, 'Gree'],
  [/hp\b/i, 'HP'], [/dell/i, 'Dell'], [/lenovo|لينوفو/i, 'Lenovo'],
];

function amountsIn(line: string): number[] {
  return [...line.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2}|\d+/g)]
    .map((m) => Number(m[0].replace(/,/g, '')))
    .filter((n) => n >= 1);
}

function money(n: number): string {
  return n.toFixed(2);
}

function cleanName(raw: string): string {
  let name = raw
    .replace(/(?:الكمية|العدد|qty|quantity)\s*[:：]?\s*\d+/gi, ' ')
    .replace(/\b\d{1,2}\s*[x×*]\b/gi, ' ')
    .replace(/\b[x×*]\s*\d{1,2}\b/gi, ' ')
    .replace(/ر\.?\s*س\.?|ريال|SAR|SR\b/gi, ' ')
    .replace(/[|•·]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/^[-–—:：.,\s]+|[-–—:：.,\s]+$/g, '');
  // Strip price/qty columns glued to either end (Arabic invoices print
  // them on either side depending on OCR reading order). Internal model
  // numbers ("شاشة 55 بوصة", "iPhone 15") are kept.
  const tokens = name.split(/\s+/).filter(Boolean);
  const isNum = (t: string) => /^[\d,]+(?:\.\d{1,2})?$/.test(t);
  while (tokens.length > 1 && isNum(tokens[tokens.length - 1])) tokens.pop();
  while (tokens.length > 1 && isNum(tokens[0])) tokens.shift();
  name = tokens.join(' ').trim();
  return name.slice(0, 80);
}

export function extractOcrLineItems(
  rawText: string,
  options: { totalAmount?: string } = {}
): OcrLineItem[] {
  const text = normalizeDigits(rawText || '');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const invoiceTotal = options.totalAmount
    ? Number(String(options.totalAmount).replace(/,/g, ''))
    : NaN;
  const items: OcrLineItem[] = [];

  for (const line of lines) {
    if (items.length >= MAX_ITEMS) break;
    if (line.length < 3 || line.length > 140) continue;
    if (SKIP_LINE.test(line) || HEADER_LINE.test(line) || META_LINE.test(line)) continue;
    if (!/[؀-ۿA-Za-z]{2,}/.test(line)) continue;

    const amounts = amountsIn(line);
    const hasDevice = DEVICE_WORD.test(line);
    // Store-name header ("متجر النور للإلكترونيات والجوالات") names a
    // sector, not a device — never a card when it carries no price.
    if (!amounts.length && /متجر|مركز|مؤسسة|شركة|معرض|\bstore\b|\bcenter\b/i.test(line)) continue;
    // Confidence gate: a priced line, or a named device. Bare text lines
    // (store name, greetings, addresses) never become devices.
    if (!amounts.length && !hasDevice) continue;
    if (amounts.length && !hasDevice && !/[؀-ۿ]{3,}|[A-Za-z]{3,}/.test(line)) continue;

    // Quantity: explicit ×N / الكمية N first, then a qty×unit=total
    // column equation, else 1.
    let quantity = 1;
    let unitPrice: number | undefined;
    let lineTotal: number | undefined;
    const explicitQty =
      line.match(/(?:الكمية|العدد|qty|quantity)\s*[:：]?\s*(\d{1,2})/i) ||
      line.match(/\b(\d{1,2})\s*[x×]\b/i) ||
      line.match(/\b[x×]\s*(\d{1,2})\b/i);
    if (explicitQty) {
      const q = Number(explicitQty[1]);
      if (q >= 1 && q <= 10) quantity = q;
    }
    if (amounts.length >= 3 && quantity === 1) {
      outer: for (let i = 0; i < amounts.length; i += 1) {
        for (let j = 0; j < amounts.length; j += 1) {
          for (let k = 0; k < amounts.length; k += 1) {
            const [q, unit, total] = [amounts[i], amounts[j], amounts[k]];
            if (i !== j && j !== k && i !== k && Number.isInteger(q) && q >= 2 && q <= 10 &&
                Math.abs(q * unit - total) < 0.51) {
              quantity = q;
              unitPrice = unit;
              lineTotal = total;
              break outer;
            }
          }
        }
      }
    }
    if (lineTotal === undefined && amounts.length) {
      lineTotal = amounts[amounts.length - 1];
      unitPrice = quantity > 1 ? lineTotal / quantity : lineTotal;
      // Two amount columns (unit, total) with explicit qty: prefer unit.
      if (quantity > 1 && amounts.length >= 2) {
        const candidate = amounts[amounts.length - 2];
        if (Math.abs(candidate * quantity - lineTotal) < 0.51) unitPrice = candidate;
      }
    }
    // A line whose only amount is the whole invoice total is the total
    // row in disguise, not a device — unless it names a device.
    if (!hasDevice && lineTotal !== undefined && Number.isFinite(invoiceTotal) &&
        Math.abs(lineTotal - invoiceTotal) < 0.51 && amounts.length === 1) continue;

    const product = cleanName(line);
    if (product.length < 2) continue;
    if (SKIP_LINE.test(product) || HEADER_LINE.test(product)) continue;
    if (!hasDevice && !amounts.length) continue;
    // Priced but nameless/generic lines are not devices.
    if (!hasDevice && /^(?:صنف|منتج|item|product|بند)$/i.test(product)) continue;

    const brand = BRANDS.find(([re]) => re.test(line))?.[1];
    items.push({
      product,
      ...(brand ? { brand } : {}),
      quantity,
      ...(unitPrice !== undefined ? { unitPrice: money(unitPrice) } : {}),
      ...(lineTotal !== undefined ? { lineTotal: money(lineTotal) } : {}),
    });
  }
  return items;
}

/** Expand quantities into one card per device, capped. */
export function expandLineItems(items: OcrLineItem[], cap = MAX_ITEMS): OcrLineItem[] {
  const out: OcrLineItem[] = [];
  for (const item of items) {
    const count = Math.max(1, Math.min(item.quantity || 1, 10));
    for (let i = 0; i < count && out.length < cap; i += 1) {
      out.push({ ...item, quantity: 1 });
    }
    if (out.length >= cap) break;
  }
  return out;
}
