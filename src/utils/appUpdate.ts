// In-app update check. Bump APP_VERSION together with public/version.json
// and the service-worker cache name on every release.
export const APP_VERSION = 104;
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

import { APK_DOWNLOAD_URL, getSiteBaseUrl } from './siteUrl';

export { APK_DOWNLOAD_URL };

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
export type VersionCheckResult =
  | { ok: true; version: number }
  | { ok: false; reason: 'http' | 'invalid' | 'network'; status?: number };

export async function fetchAvailableVersion(): Promise<VersionCheckResult> {
  const base = `${getSiteBaseUrl()}version.json`;
  let response: Response;
  try {
    response = await fetch(`${base}?t=${Date.now()}`, { cache: 'no-store' });
  } catch {
    return { ok: false, reason: 'network' };
  }
  if (!response.ok) return { ok: false, reason: 'http', status: response.status };
  try {
    const data = (await response.json()) as { version?: unknown };
    const version = parseVersion(data.version);
    return version === null ? { ok: false, reason: 'invalid' } : { ok: true, version };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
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
      // Wait until the new worker actually controls the page before
      // reloading, otherwise the reload can serve the old version again.
      const controlled = new Promise<void>((resolve) => {
        const done = () => resolve();
        navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
        window.setTimeout(done, 4000);
      });
      await registration.update();
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
      await controlled;
    }
  } catch {
    /* Reloading still fetches the newest version (network-first SW). */
  }
  window.location.reload();
}
