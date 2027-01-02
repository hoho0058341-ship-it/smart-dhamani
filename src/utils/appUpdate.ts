// In-app update check. Bump APP_VERSION together with public/version.json
// and the service-worker cache name on every release.
export const APP_VERSION = 126;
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

/**
 * Decide the launch auto-update: reload only when a strictly newer
 * version is published and this session has not already reloaded for
 * that exact version (loop protection if the new bundle still cannot
 * be fetched).
 */
export function shouldAutoReload(
  available: number | null,
  current: number,
  triedVersion: string | null,
): boolean {
  return isNewerVersion(available, current) && triedVersion !== String(available);
}

const AUTO_UPDATE_TRIED_KEY = 'smart-dhamani-auto-update-tried';

/**
 * On launch, read the published version without any cache; if it is
 * newer than this bundle, drop only the service-worker Cache Storage
 * (never localStorage/IndexedDB, so user data and the signed-in
 * session stay untouched) and reload once with a cache-busting
 * parameter so a stale HTTP/WebView cache cannot serve the old page.
 */
export async function checkForAppUpdateOnLaunch(): Promise<void> {
  try {
    const result = await fetchAvailableVersion();
    if (!result.ok) return;
    let tried: string | null = null;
    try {
      tried = window.sessionStorage.getItem(AUTO_UPDATE_TRIED_KEY);
    } catch {
      /* sessionStorage unavailable: still allow one reload attempt */
    }
    if (!shouldAutoReload(result.version, APP_VERSION, tried)) return;
    try {
      window.sessionStorage.setItem(AUTO_UPDATE_TRIED_KEY, String(result.version));
    } catch {
      /* ignore */
    }
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
    } catch {
      /* cache cleanup is best-effort; the reload below still runs */
    }
    try {
      const registration = await navigator.serviceWorker?.getRegistration?.();
      await registration?.update?.();
      registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      /* ignore */
    }
    const url = new URL(window.location.href);
    url.searchParams.set('sd_v', String(result.version));
    window.location.replace(url.toString());
  } catch {
    /* update check must never block opening the app */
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
