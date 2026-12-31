import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './i18n.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';
import { ARABIC_DIGITS_RE, toEnglishDigits } from './utils/englishDigits';
import { checkForAppUpdateOnLaunch } from './utils/appUpdate';

// Self-update on launch: if a newer version is published, clear the
// stale service-worker cache and reload once (data/session untouched).
if (import.meta.env.PROD) void checkForAppUpdateOnLaunch();

// All numerals in the app are English digits (1234567890): convert
// Arabic-Indic digits as they are typed/pasted into any field (never in
// password fields, where digits are part of the secret), and convert any
// Arabic-Indic digits that arrive in displayed text, placeholders or
// pre-filled field values from stored data.
document.addEventListener('input', (event) => {
  const el = event.target as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el || !('value' in el) || typeof el.value !== 'string') return;
  if (el instanceof HTMLInputElement && el.type === 'password') return;
  if (!ARABIC_DIGITS_RE.test(el.value)) return;
  const converted = toEnglishDigits(el.value);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, converted);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, true);

function convertDisplayedDigits(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue || '';
    if (ARABIC_DIGITS_RE.test(text)) node.nodeValue = toEnglishDigits(text);
  }
  if (root instanceof Element) {
    const els = [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')];
    for (const el of els) {
      for (const attr of ['placeholder', 'title', 'aria-label']) {
        const v = el.getAttribute?.(attr);
        if (v && ARABIC_DIGITS_RE.test(v)) el.setAttribute(attr, toEnglishDigits(v));
      }
    }
    root.querySelectorAll('input,textarea').forEach((el) => {
      const field = el as HTMLInputElement | HTMLTextAreaElement;
      if (field instanceof HTMLInputElement && field.type === 'password') return;
      if (typeof field.value === 'string' && ARABIC_DIGITS_RE.test(field.value)) {
        const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(field, toEnglishDigits(field.value));
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }
}

const digitsObserver = new MutationObserver((mutations) => {
  for (const m of mutations) {
    if (m.type === 'characterData' && m.target.nodeValue && ARABIC_DIGITS_RE.test(m.target.nodeValue)) {
      m.target.nodeValue = toEnglishDigits(m.target.nodeValue);
    }
    m.addedNodes.forEach((n) => convertDisplayedDigits(n));
  }
});
digitsObserver.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ErrorBoundary>
);

// Register the service worker on the website only (not inside the Android
// app, where assets are already bundled) so iPhone users can add the site
// to the home screen and open it full-screen like an app.
const isNativeApp = Boolean(
  (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
);
if (import.meta.env.PROD && !isNativeApp && 'serviceWorker' in navigator) {
  // When a newer worker takes over an already-controlled page, reload once
  // so the user actually sees the new release instead of the old bundle.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadingForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      // updateViaCache 'none': always check the server for a new sw.js,
      // never the HTTP cache, so releases are detected immediately.
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((registration) => {
        void registration.update().catch(() => {});
        const checkForUpdate = () => void registration.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate();
        });
        window.addEventListener('focus', checkForUpdate);
      })
      .catch(() => {
        /* Offline support is optional; the site still works without it. */
      });
  });
}
