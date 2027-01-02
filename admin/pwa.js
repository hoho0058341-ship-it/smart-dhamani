/* PWA — لوحة «إدارة ضماني الذكي»:
   تسجيل Service Worker الخاص باللوحة، إخفاء شاشة البداية، وزر «تثبيت التطبيق». */
(function () {
  'use strict';

  /* ---------- تسجيل Service Worker بسكوب اللوحة فقط ---------- */
  /* يُسجَّل فور تنفيذ هذا الملف (آخر سكربتات الصفحة) لا عند اكتمال load،
     حتى يصبح SW اللوحة هو المتحكم بسكوبه بأبكر لحظة ممكنة ولا يبقى
     تنقّل اللوحة تحت رحمة أي SW آخر أوسع سكوباً. */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .catch(function () { /* اللوحة تعمل بدونه */ });
  }

  /* ---------- شاشة البداية ---------- */
  function hideSplash() {
    var sp = document.getElementById('splash');
    if (!sp || sp.classList.contains('gone')) return;
    sp.classList.add('gone');
    setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 450);
  }
  window.addEventListener('load', function () { setTimeout(hideSplash, 350); });
  setTimeout(hideSplash, 4000); // أمان: لا تبقَ الشاشة عالقة أبداً

  /* ---------- تثبيت التطبيق ---------- */
  var deferredPrompt = null;
  var installBtn = document.getElementById('installBtn');
  var iosHint = document.getElementById('iosHint');

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn && !isStandalone()) installBtn.classList.remove('hidden');
  });

  if (installBtn) {
    installBtn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        installBtn.classList.add('hidden');
      });
    });
  }

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
    if (iosHint) iosHint.classList.add('hidden');
  });

  /* آيفون/سفاري: لا يوجد beforeinstallprompt — أظهر تلميحاً يدوياً */
  var ua = window.navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS && !isStandalone() && iosHint) {
    iosHint.classList.remove('hidden');
    var closeBtn = document.getElementById('iosHintClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { iosHint.classList.add('hidden'); });
  }
})();
