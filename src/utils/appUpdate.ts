// In-app update check. Bump APP_VERSION together with public/version.json
// and the service-worker cache name on every release.
export const APP_VERSION = 44;
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

export const APK_DOWNLOAD_URL =
  'https://github.com/hoho0058341-ship-it/smart-dhamani/releases/download/android-latest/smart-dhamani.apk';
const SITE_VERSION_URL =
  'https://hoho0058341-ship-it.github.io/smart-dhamani/version.json';

export function isNativeApp(): boolean {
  return Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
      ?.isNativePlatform?.(),
  );
}

export function parseVersion(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string') {
    const match = value.match(/\d+/);
    if (match) return Number(match[0]);
  }
  return null;
}

export function isNewerVersion(available: number | null, current = APP_VERSION): boolean {
  return available !== null && available > current;
}

/** Fetch the published version number; null when unreachable/invalid. */
export async function fetchAvailableVersion(): Promise<number | null> {
  const base = isNativeApp() ? SITE_VERSION_URL : `${import.meta.env.BASE_URL}version.json`;
  const response = await fetch(`${base}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) return null;
  const data = (await response.json()) as { version?: unknown };
  return parseVersion(data.version);
}

/** Apply the update: APK download in the Android app, SW refresh on web. */
export async function applyAppUpdate(): Promise<void> {
  if (isNativeApp()) {
    window.open(APK_DOWNLOAD_URL, '_blank');
    return;
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.();
    if (registration) {
      await registration.update();
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch {
    /* Reloading still fetches the newest version (network-first SW). */
  }
  window.location.reload();
}
