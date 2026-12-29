// Android autofill/keyboards sometimes insert spaces inside an email
// (e.g. "name@gmail . com"), which Firebase rejects as invalid-email.
// Strip all whitespace anywhere in the address before sign-in/register.
export function normalizeEmail(value: string): string {
  return value.replace(/\s+/g, '').trim().toLowerCase();
}
