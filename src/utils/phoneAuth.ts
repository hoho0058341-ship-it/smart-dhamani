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

// Firebase returns auth/operation-not-allowed for phone OTP not only when
// the Phone provider is disabled, but also when the project's SMS region
// policy does not allow the destination country. For new projects the
// default policy allows no regions, so Saudi numbers are refused with
// "SMS unable to be sent until this region enabled by the app developer"
// even though Phone shows Enabled in the console. The fix is a console
// setting (Authentication -> Settings -> SMS region policy -> allow
// Saudi Arabia), not app code; this helper only names the real cause.
export function isSmsRegionNotAllowed(code: string, message: string): boolean {
  const c = (code || '').toLowerCase();
  const m = (message || '').toLowerCase();
  return (
    c.includes('operation-not-allowed') &&
    (m.includes('region') || m.includes('sms unable') || m.includes('sms not sent'))
  );
}
