// All numerals in the app are English digits 1234567890, in every screen,
// field, date, amount and counter. Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) and
// Eastern Arabic digits (۰۱۲۳۴۵۶۷۸۹) convert to English without changing
// the value.
export const ARABIC_DIGITS_RE = /[\u0660-\u0669\u06f0-\u06f9]/;

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, '.')
    .replace(/\u066c/g, ',');
}
