// Google sign-in helpers.
//
// On mobile browsers signInWithPopup frequently fails with
// auth/internal-error (the popup window / cross-domain auth handler cannot
// complete), while signInWithRedirect works. These error codes therefore
// fall back to the redirect flow instead of surfacing a raw error.
const REDIRECT_FALLBACK_CODES = [
  'popup-blocked',
  'operation-not-supported-in-this-environment',
  'web-storage-unsupported',
  'internal-error',
];

export function shouldFallbackToRedirect(code: string): boolean {
  const normalized = (code || '').toLowerCase();
  return REDIRECT_FALLBACK_CODES.some((c) => normalized.includes(c));
}

export const GOOGLE_REDIRECT_FLAG = 'sd-google-redirect-pending';
