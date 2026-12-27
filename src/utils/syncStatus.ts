export type SyncPhase = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncState {
  phase: SyncPhase;
  /** ISO time of the last successful sync (manual or automatic). */
  lastSyncAt: string | null;
  /** Records confirmed in the account after the last successful sync. */
  syncedCount: number | null;
  /** Arabic/English error message for the last failed attempt. */
  error: string | null;
}

export const initialSyncState: SyncState = {
  phase: 'idle',
  lastSyncAt: null,
  syncedCount: null,
  error: null,
};

/** Honest, specific Arabic message for a failed sync — never generic. */
export function syncErrorMessage(error: unknown, isEn: boolean): string {
  const code = (error as { code?: string })?.code ?? '';
  const message = error instanceof Error ? error.message : '';
  if (code === 'auth/no-session' || message === 'no-session') {
    return isEn
      ? 'You are not signed in. Sign in to your account first, then sync — your data stays on this device until then.'
      : 'أنت غير مسجّل الدخول. سجّل دخولك بحسابك أولاً ثم زامِن — بياناتك على هذا الجهاز فقط حتى ذلك الحين.';
  }
  if (code.includes('permission-denied')) {
    return isEn
      ? 'The cloud refused the save (permission denied). Your data is safe on this device; sign in with the same account and try again.'
      : 'رفضت السحابة الحفظ (لا توجد صلاحية). بياناتك محفوظة على هذا الجهاز؛ سجّل دخولك بنفس الحساب وحاول مرة أخرى.';
  }
  if (
    code.includes('unavailable') ||
    code.includes('network') ||
    message.toLowerCase().includes('offline')
  ) {
    return isEn
      ? 'No internet connection. Your data is safe on this device and will sync when the connection returns.'
      : 'لا يوجد اتصال بالإنترنت. بياناتك محفوظة على هذا الجهاز وستُزامَن عند عودة الاتصال.';
  }
  return isEn
    ? `Sync failed${code ? ` (${code})` : ''}. Your data is safe on this device; try again.`
    : `تعذّرت المزامنة${code ? ` (${code})` : ''}. بياناتك محفوظة على هذا الجهاز؛ حاول مرة أخرى.`;
}

/** «آخر مزامنة: اليوم 03:15 ص» style label, or null when never synced. */
export function formatLastSync(lastSyncAt: string | null, isEn: boolean): string | null {
  if (!lastSyncAt) return null;
  const date = new Date(lastSyncAt);
  if (Number.isNaN(date.getTime())) return null;
  const formatted = new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-SA-u-nu-latn', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return isEn ? `Last sync: ${formatted}` : `آخر مزامنة: ${formatted}`;
}

/**
 * Honest card verdict: "everything is in your account" only when the
 * last sync succeeded, nothing is device-only, and the account count
 * covers the device count. A 0-record success beside local records,
 * or any error phase, must never read as safe-to-delete.
 */
export function syncCardVerdict(
  state: SyncState,
  localCount: number,
  localOnlyCount: number,
  isEn: boolean
): string | null {
  if (state.phase === 'syncing') return null;
  if (state.phase === 'error') {
    return isEn
      ? `${localCount} records on this device; not all of them are in your account yet. Do not delete the app.`
      : `${localCount} سجل على هذا الجهاز، ولم يصل كلها إلى حسابك بعد. لا تحذف التطبيق.`;
  }
  if (localOnlyCount > 0) return null; // device-only warning line covers it
  if (state.phase === 'success') {
    if (localCount === 0) {
      return isEn
        ? 'No records yet on this device or in your account.'
        : 'لا سجلات بعد على هذا الجهاز ولا في حسابك.';
    }
    if (state.syncedCount != null && state.syncedCount >= localCount) {
      return isEn
        ? 'Everything is in your account. Safe to update or reinstall.'
        : 'كل بياناتك في حسابك. آمن تحدّث التطبيق أو تعيد تثبيته.';
    }
    return isEn
      ? `${localCount} records on this device; sync again to confirm they are all in your account.`
      : `${localCount} سجل على هذا الجهاز؛ زامِن مرة أخرى للتأكد أن كلها في حسابك.`;
  }
  return null;
}
