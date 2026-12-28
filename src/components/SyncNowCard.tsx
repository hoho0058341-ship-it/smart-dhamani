import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { CloudSyncIcon } from './AppIcons';
import { useLanguage } from '../i18n';
import { formatLastSync, syncCardVerdict, type SyncState } from '../utils/syncStatus';

interface SyncNowCardProps {
  syncState: SyncState;
  /** Records on this device that have not reached the account yet. */
  localOnlyCount: number;
  /** Total records on this device (warranties + claims). */
  localCount: number;
  onSyncNow: () => void;
}

/**
 * A real, visible manual sync: pulls the account copy, merges it with the
 * device copy (upload-only, never wipes the cloud), pushes the result back
 * and reports exactly what happened. Reassurance before deleting/updating.
 */
export function SyncNowCard({ syncState, localOnlyCount, localCount, onSyncNow }: SyncNowCardProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const syncing = syncState.phase === 'syncing';
  const lastSync = formatLastSync(syncState.lastSyncAt, isEn);
  const verdict = syncCardVerdict(syncState, localCount, localOnlyCount, isEn);

  return (
    <section className="dhamani-card border border-[#cce3d5] bg-[#eef8f2] px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CloudSyncIcon className="h-10 w-10 shrink-0 min-[431px]:h-12 min-[431px]:w-12" />
          <div className="min-w-0">
            <h2 className="text-[14px] font-extrabold text-[#0f5132]">
              {isEn ? 'Cloud sync' : 'المزامنة السحابية'}
            </h2>
            <p className="text-[12px] text-[#456655]" aria-live="polite">
              {syncing
                ? isEn
                  ? 'Syncing now…'
                  : 'جارية المزامنة الآن…'
                : syncState.phase === 'error' && syncState.error
                  ? syncState.error
                  : lastSync
                    ? `${lastSync}${
                        syncState.syncedCount != null
                          ? isEn
                            ? ` · ${syncState.syncedCount} records in your account`
                            : ` · ${syncState.syncedCount} سجل في حسابك`
                          : ''
                      }`
                    : isEn
                      ? 'Not synced yet. Sync before deleting or updating the app.'
                      : 'لم تتم المزامنة بعد. زامِن قبل حذف التطبيق أو تحديثه.'}
            </p>
            {!syncing && localOnlyCount > 0 && (
              <p className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-[#9a6206]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {isEn
                  ? `${localOnlyCount} unsynced changes on this device. Press “Sync now” to upload them.`
                  : `${localOnlyCount} تغيير غير مزامن على هذا الجهاز. اضغط «مزامنة الآن» لرفعه.`}
              </p>
            )}
            {!syncing && verdict && (
              <p className={`mt-0.5 flex items-center gap-1 text-[12px] font-bold ${syncState.phase === 'error' ? 'text-[#b42318]' : 'text-[#198754]'}`}>
                {syncState.phase === 'error' ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                )}
                {verdict}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={syncing}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 min-[431px]:flex-initial text-[13px] font-extrabold text-white transition hover:bg-[#146c43] disabled:cursor-wait disabled:opacity-70"
        >
          {syncing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {syncing ? (isEn ? 'Syncing…' : 'جارية المزامنة…') : isEn ? 'Sync now' : 'مزامنة الآن'}
        </button>
      </div>
    </section>
  );
}
