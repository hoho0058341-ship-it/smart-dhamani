import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './i18n.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// All numerals in the app are English digits (0-9): convert Arabic-Indic
// digits as they are typed/pasted into any field, without changing values.
document.addEventListener('input', (event) => {
  const el = event.target as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el || !('value' in el) || typeof el.value !== 'string') return;
  if (!/[\u0660-\u0669\u06f0-\u06f9]/.test(el.value)) return;
  const converted = el.value
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, converted);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, true);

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
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* Offline support is optional; the site still works without it. */
    });
  });
}
