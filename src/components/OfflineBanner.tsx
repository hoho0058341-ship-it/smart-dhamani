import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw, Wifi, X } from 'lucide-react';

interface OfflineBannerProps {
  isEn: boolean;
  /** Records changed on this device since the last manual sync. */
  localOnlyCount: number;
  /** Signed-in account exists, so the manual sync button can run. */
  canSync: boolean;
  syncing: boolean;
  onSyncNow: () => void;
}

/**
 * Connectivity strip. Offline: warns that changes stay on the device.
 * Back online: offers «مزامنة الآن» as a button only — reconnecting
 * never syncs warranties in the background (manual-press rule).
 */
export function OfflineBanner({ isEn, localOnlyCount, canSync, syncing, onSyncNow }: OfflineBannerProps) {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [reconnected, setReconnected] = useState(false);

  useEffect(() => {
    const goOffline = () => { setOnline(false); setReconnected(false); };
    const goOnline = () => { setOnline(true); setReconnected(true); };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (online && !reconnected) return null;

  return (
    <div
      role={online ? 'status' : 'alert'}
      aria-live="polite"
      className={`no-print fixed inset-x-0 top-0 z-[90] px-3 pt-[max(env(safe-area-inset-top),0px)] text-white shadow-md ${
        online ? 'bg-[#146c43]' : 'bg-[#8a5a12]'
      }`}
    >
      <div className="mx-auto flex min-h-[44px] w-full max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1.5 text-center">
        {online ? <Wifi className="h-4 w-4 shrink-0" /> : <CloudOff className="h-4 w-4 shrink-0" />}
        <p className="min-w-0 text-[12.5px] font-bold leading-snug">
          {online
            ? isEn
              ? 'Connection is back. Sync when you are ready — nothing was sent automatically.'
              : 'عاد الاتصال بالإنترنت. زامِن متى ما جاهز — لم يُرسل شيء تلقائياً.'
            : isEn
              ? `No internet connection. Your data stays on this device${localOnlyCount > 0 ? ` (${localOnlyCount} unsynced)` : ''} until you sync.`
              : `لا يوجد اتصال بالإنترنت. بياناتك محفوظة على هذا الجهاز${localOnlyCount > 0 ? ` (${localOnlyCount} غير مُزامَن)` : ''} حتى تضغط مزامنة.`}
        </p>
        {online && canSync && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => { onSyncNow(); setReconnected(false); }}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-[12px] font-extrabold text-[#0f5132] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {isEn ? 'Sync now' : 'مزامنة الآن'}
          </button>
        )}
        {online && (
          <button
            type="button"
            aria-label={isEn ? 'Dismiss' : 'إغلاق'}
            onClick={() => setReconnected(false)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/90 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
