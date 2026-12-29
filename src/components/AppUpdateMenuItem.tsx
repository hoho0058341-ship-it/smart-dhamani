import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Download, RefreshCw } from 'lucide-react';
import { useLanguage } from '../i18n';
import {
  APP_VERSION,
  APP_VERSION_LABEL,
  applyAppUpdate,
  fetchAvailableVersion,
  isNativeApp,
  isNewerVersion,
} from '../utils/appUpdate';

/**
 * «تحديث التطبيق» خانة في القائمة الجانبية تحت الإعدادات مباشرة:
 * شارة «يوجد تحديث» عند توفر نسخة أحدث، والنسخة الحالية والمتوفرة،
 * وزر «حدّث الآن» دون أي رابط خارجي يرسله أحد.
 */
export function AppUpdateMenuItem() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [expanded, setExpanded] = useState(false);
  const [available, setAvailable] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const result = await fetchAvailableVersion();
      if (result.ok) {
        setAvailable(result.version);
        setCheckError(null);
      } else {
        setAvailable(null);
        setCheckError(
          result.reason === 'http'
            ? isEn
              ? `Version file returned error ${result.status}.`
              : `ملف النسخة ردّ بخطأ ${result.status}.`
            : result.reason === 'invalid'
              ? isEn
                ? 'Version file is invalid.'
                : 'ملف النسخة غير صالح.'
              : isEn
                ? 'Could not reach the version file; check your connection.'
                : 'تعذّر الوصول لملف النسخة، تأكد من الاتصال.',
        );
      }
    } catch {
      setCheckError(isEn ? 'Version check failed.' : 'فشل التحقق من النسخة.');
    } finally {
      setChecking(false);
      setChecked(true);
    }
  }, [isEn]);

  // Version check only (no data sync): lets the badge appear by itself.
  useEffect(() => {
    void check();
  }, [check]);

  const hasUpdate = isNewerVersion(available);

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex min-h-[50px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-start text-[14px] font-medium text-[#d8efe2] transition-colors hover:bg-white/10 hover:text-white"
      >
        <span className="flex items-center gap-3 whitespace-nowrap">
          <span className="nav-icon-3d grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eef8f2] text-[#0f4c2c] shadow-sm">
            <RefreshCw className={`h-5 w-5 ${checking ? 'animate-spin' : ''}`} />
          </span>
          <span>{isEn ? 'App Update' : 'تحديث التطبيق'}</span>
        </span>
        <span className="flex items-center gap-1.5">
          {hasUpdate && (
            <span className="rounded-full bg-[#f59e0b] px-2 py-0.5 text-[10.5px] font-extrabold text-[#451a03]">
              {isEn ? 'Update available' : 'يوجد تحديث'}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {expanded && (
        <div className="mx-1 mb-1 space-y-2 rounded-xl bg-white/10 px-3.5 py-3 text-[12.5px] text-[#d8efe2]">
          <p className="flex items-center justify-between">
            <span>{isEn ? 'Current version' : 'النسخة الحالية'}</span>
            <span className="font-mono font-bold text-white" dir="ltr">
              {APP_VERSION_LABEL}
            </span>
          </p>
          <p className="flex items-center justify-between">
            <span>{isEn ? 'Available version' : 'النسخة المتوفرة'}</span>
            <span className="font-mono font-bold text-white" dir="ltr">
              {available !== null ? `v${available}` : '—'}
            </span>
          </p>
          {checked && !checking && !hasUpdate && !checkError && (
            <p className="font-bold text-[#a7f3d0]">
              {isEn ? 'You are on the latest version ✓' : 'أنت على أحدث نسخة ✓'}
            </p>
          )}
          {checkError && !checking && (
            <p className="font-bold text-[#fde68a]">
{checkError}
            </p>
          )}
          {hasUpdate && (
            <button
              type="button"
              onClick={() => void applyAppUpdate()}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#1b6b3e] px-3 text-[13px] font-extrabold text-white transition-colors hover:bg-[#157347]"
            >
              <Download className="h-4 w-4" />
              <span>
                {isNativeApp()
                  ? isEn
                    ? 'Update now (download APK)'
                    : 'حدّث الآن (تنزيل التطبيق)'
                  : isEn
                    ? 'Update now'
                    : 'حدّث الآن'}
              </span>
            </button>
          )}
          <button
            type="button"
            disabled={checking}
            onClick={() => void check()}
            className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-white/25 px-3 text-[12.5px] font-bold text-white transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>
              {checking
                ? isEn
                  ? 'Checking…'
                  : 'جارٍ التحقق…'
                : isEn
                  ? 'Check for updates'
                  : 'التحقق من التحديث'}
            </span>
          </button>
          <p className="text-[11px] leading-5 text-[#bfe3d0]">
            {isEn
              ? `Installed over your current app (v${APP_VERSION}); your data stays.`
              : 'يُثبَّت فوق نسختك الحالية وبياناتك تبقى كما هي.'}
          </p>
        </div>
      )}
    </div>
  );
}
