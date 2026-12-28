// Domain-ready site links: every share/accept/verify/update URL is
// derived from the domain the app is actually served from, so moving
// to an official domain later needs no code change on the web.
// The only hard-coded repository link left is the APK download below
// (GitHub Releases); the native app has no public origin of its own,
// so its share/version links fall back to the published Pages site
// derived from that same repository link.
export const APK_DOWNLOAD_URL =
  'https://github.com/hoho0058341-ship-it/smart-dhamani/releases/download/android-latest/smart-dhamani.apk';

/** Published Pages site derived from the APK repository link. */
export function publishedSiteFallback(apkUrl: string = APK_DOWNLOAD_URL): string {
  const match = apkUrl.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\//);
  return match ? `https://${match[1]}.github.io/${match[2]}/` : apkUrl;
}

export interface SiteLocationLike {
  protocol: string;
  hostname: string;
  origin: string;
  pathname: string;
}

/**
 * Site base URL (always ending in '/') for a served location:
 * origin + basePath directory. Local/native origins (localhost,
 * capacitor://) have no public link to share, so they fall back to
 * the published site.
 */
export function deriveSiteBaseUrl(location?: SiteLocationLike | null): string {
  if (
    !location ||
    (location.protocol !== 'http:' && location.protocol !== 'https:') ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    !location.origin ||
    location.origin === 'null'
  ) {
    return publishedSiteFallback();
  }
  let dir = location.pathname || '/';
  if (!dir.endsWith('/')) dir = dir.slice(0, dir.lastIndexOf('/') + 1);
  return `${location.origin}${dir}`;
}

/** Current site base URL: window.location.origin + basePath. */
export function getSiteBaseUrl(): string {
  return deriveSiteBaseUrl(typeof window !== 'undefined' ? window.location : null);
}
