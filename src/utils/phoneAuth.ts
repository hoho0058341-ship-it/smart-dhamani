// Saudi mobile normalization for Firebase Phone Auth.
// Accepts 05xxxxxxxx, 5xxxxxxxx, 9665xxxxxxxx, +9665xxxxxxxx,
// 009665xxxxxxxx and Arabic-Indic digits; returns +9665XXXXXXXX
// or '' when the input is not a valid Saudi mobile number.
export function normalizeSaudiPhone(value: string): string {
  const western = (value || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  let digits = western.replace(/[^+\d]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  if (digits.startsWith('+9660')) digits = `+966${digits.slice(5)}`;
  if (digits.startsWith('966')) digits = `+${digits}`;
  if (digits.startsWith('05')) digits = `+966${digits.slice(1)}`;
  else if (digits.startsWith('5')) digits = `+966${digits}`;
  return /^\+9665\d{8}$/.test(digits) ? digits : '';
}
