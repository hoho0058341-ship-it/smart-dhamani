// Official "Balagh Tijari" (بلاغ تجاري) app of the Saudi Ministry of Commerce.
// Package verified from its Google Play listing (developer: Ministry of
// Commerce); the fallback is the ministry's own app-download page, which the
// ministry publishes as the approved channel together with the 1900 line.
export const BALAGH_TIJARI_PACKAGE = 'sa.gov.mc.balaghtejari';
export const BALAGH_TIJARI_OFFICIAL_URL = 'https://mc.gov.sa/C-app';

/**
 * Link that opens the installed Balagh Tijari app on Android. If the app is
 * not installed, Android/Chrome falls back to the ministry's official page
 * instead of failing. Other platforms go straight to that official page,
 * which routes each device to its store listing.
 */
export function getBalaghTijariHref(userAgent = ''): string {
  if (/android/i.test(userAgent)) {
    const fallback = encodeURIComponent(BALAGH_TIJARI_OFFICIAL_URL);
    return (
      'intent:#Intent;action=android.intent.action.MAIN;' +
      'category=android.intent.category.LAUNCHER;' +
      `package=${BALAGH_TIJARI_PACKAGE};` +
      `S.browser_fallback_url=${fallback};end`
    );
  }
  return BALAGH_TIJARI_OFFICIAL_URL;
}

export function currentBalaghTijariHref(): string {
  return getBalaghTijariHref(
    typeof navigator !== 'undefined' ? navigator.userAgent : ''
  );
}
