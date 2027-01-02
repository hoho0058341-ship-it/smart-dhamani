/* Service Worker — لوحة «إدارة ضماني الذكي» (PWA)
   السكوب: مسار اللوحة فقط (/smart-dhamani/admin/) — مستقل عن SW تطبيق الأفراد.
   يُخزَّن الغلاف الأساسي فقط (الصفحة وملفاتها الثابتة) للفتح السريع وشاشة عدم الاتصال.
   لا تُخزَّن أي بيانات Firestore أو حسابات أو استجابات APIs إطلاقاً — البيانات دائماً من الشبكة. */
'use strict';

var CACHE = 'sdm-admin-v1';
var SHELL = [
  './',
  './index.html',
  './admin.js',
  './firebase-config.js',
  './pwa.js',
  './manifest.webmanifest',
  './offline.html',
  '../icon-192.png',
  '../icon-512.png',
  '../apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE && key.indexOf('sdm-admin-') === 0) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return; // الكتابات وطلبات APIs تمر كما هي دون أي تدخل

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  // أي نطاق خارجي (Firebase / Google / gstatic) لا يُعترض ولا يُخزَّن أبداً
  if (url.origin !== self.location.origin) return;

  // خارج سكوب اللوحة: لا تدخل
  if (url.pathname.indexOf('/admin/') === -1 && !/\/admin$/.test(url.pathname)) return;

  // تنقّل الصفحات: الشبكة أولاً، ثم الكاش، ثم صفحة عدم الاتصال
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./offline.html');
        });
      })
    );
    return;
  }

  // ملفات الغلاف الثابتة داخل السكوب: الشبكة أولاً مع تحديث الكاش، والكاش عند الفشل
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true });
    })
  );
});
