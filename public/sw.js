/* Smart Dhamani service worker: makes the website installable/full-screen
   on iPhone (Add to Home Screen) and usable offline after first visit.
   Network-first so users always get the newest version when online. */
const CACHE = 'smart-dhamani-v128-20270102';
const CORE = ['./', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('smart-dhamani-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // لوحة الإدارة (/admin/) لها Service Worker خاص بها بسكوب مستقل:
  // لا تعترض أي طلب في مسارها إطلاقاً — لا تنقّل ولا ملف — وإلا خدمتها
  // قشرة الأفراد عند فشل الشبكة فتفتح الإدارة بمحتوى الأفراد.
  if (url.pathname.includes('/admin/') || url.pathname.endsWith('/admin')) return;
  // Update check must always read the published version, never a cached one.
  if (url.pathname.endsWith('/version.json')) return;

  // Page loads must revalidate with the server, never reuse the browser
  // HTTP cache (GitHub Pages sends max-age=600), or a fresh release can
  // stay invisible for minutes after publishing.
  const networkRequest =
    request.mode === 'navigate' || url.pathname.endsWith('.html')
      ? new Request(request, { cache: 'no-cache' })
      : request;
  event.respondWith(
    fetch(networkRequest)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell = await caches.match('./', { ignoreSearch: true });
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
