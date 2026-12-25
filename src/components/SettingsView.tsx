import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  BellRing,
  Download,
  FileCode2,
  Globe,
  QrCode,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { UserProfile } from '../types/warranty';
import { useLanguage } from '../i18n';

interface SettingsViewProps {
  profile: UserProfile;
  warrantiesCount: number;
  claimsCount: number;
  onSaveProfile: (profile: UserProfile) => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onImportJSON: (jsonText: string) => void;
  onRequestResetDemoData: () => void;
  onRequestClearAllData: () => void;
  onOpenConsumerQR?: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const THRESHOLD_OPTIONS = [7, 14, 30, 60];

export function SettingsView({
  profile,
  warrantiesCount,
  claimsCount,
  onSaveProfile,
  onExportJSON,
  onExportCSV,
  onImportJSON,
  onRequestResetDemoData,
  onRequestClearAllData,
  onOpenConsumerQR,
  onNotify,
}: SettingsViewProps) {
  const { t, lang, setLang } = useLanguage();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);
  const [threshold, setThreshold] = useState(profile.warningThresholdDays);
  const [notificationsEnabled, setNotificationsEnabled] = useState(profile.notificationsEnabled);
  const [permissionState, setPermissionState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [downloadingCode, setDownloadingCode] = useState(false);

  const handleDownloadSourceFile = async (
    filename: 'damani-smart-full-code.txt' | 'damani-smart-project.zip',
    shareMode = false
  ) => {
    setDownloadingCode(true);
    try {
      const url = `${import.meta.env.BASE_URL}${filename}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('File not found');
      const blob = await res.blob();
      const mimeType =
        filename.endsWith('.txt') ? 'text/plain;charset=utf-8' : 'application/zip';
      const typedBlob = new Blob([blob], { type: mimeType });

      if (shareMode && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([typedBlob], filename, { type: mimeType });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ title: filename, files: [file] });
          return;
        }
      }

      const objectUrl = URL.createObjectURL(typedBlob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      onNotify(
        lang === 'ar'
          ? `تم بدء تحميل الملف: ${filename}`
          : `Started downloading: ${filename}`
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      onNotify(
        lang === 'ar'
          ? 'تعذر تحميل الملف حالياً، جرّب زر المشاركة أو افتح النسخة داخل التطبيق.'
          : 'Could not download file right now. Try the Share button instead.',
        'error'
      );
    } finally {
      setDownloadingCode(false);
    }
  };
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setPhone(profile.phone);
    setCity(profile.city);
    setThreshold(profile.warningThresholdDays);
    setNotificationsEnabled(profile.notificationsEnabled);
  }, [profile]);

  const handleThresholdSelect = (days: number) => {
    setThreshold(days);
    onSaveProfile({
      ...profile,
      name: name.trim() || profile.name,
      email: email.trim() || profile.email,
      phone: phone.trim(),
      city: city.trim(),
      warningThresholdDays: days,
      notificationsEnabled,
    });
  };

  const handleToggleNotifications = () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    onSaveProfile({
      ...profile,
      name: name.trim() || profile.name,
      email: email.trim() || profile.email,
      phone: phone.trim(),
      city: city.trim(),
      warningThresholdDays: threshold,
      notificationsEnabled: next,
    });
  };

  const handleRequestPermission = async () => {
    if (typeof Notification === 'undefined') {
      onNotify(
        lang === 'ar'
          ? 'متصفحك لا يدعم إشعارات النظام.'
          : 'Your browser does not support system notifications.',
        'error'
      );
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermissionState(result);
      if (result === 'granted') {
        setNotificationsEnabled(true);
        onSaveProfile({
          ...profile,
          warningThresholdDays: threshold,
          notificationsEnabled: true,
        });
        onNotify(
          lang === 'ar'
            ? 'تم تفعيل إذن إشعارات المتصفح بنجاح'
            : 'Browser notification permission enabled'
        );
      } else {
        onNotify(
          lang === 'ar'
            ? 'لم يتم منح إذن الإشعارات من المتصفح.'
            : 'Notification permission was not granted.',
          'error'
        );
      }
    } catch {
      onNotify(
        lang === 'ar' ? 'تعذر طلب إذن الإشعارات حالياً.' : 'Unable to request permission right now.',
        'error'
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveProfile({
      ...profile,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      warningThresholdDays: threshold,
      notificationsEnabled,
    });
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJSON(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const permissionLabel =
    permissionState === 'granted'
      ? lang === 'ar'
        ? 'مفعّل'
        : 'Enabled'
      : permissionState === 'denied'
        ? lang === 'ar'
          ? 'مرفوض'
          : 'Denied'
        : permissionState === 'unsupported'
          ? lang === 'ar'
            ? 'غير مدعوم'
            : 'Unsupported'
          : lang === 'ar'
            ? 'بانتظار الموافقة'
            : 'Pending';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        {/* Language Switcher Card */}
        <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 flex items-center gap-3 border-b border-[#e8f2ec] pb-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f5ee] text-[#0f5132]">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-[#0f5132]">
                {t.settings.languageSection}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#5d786a]">
                {t.settings.languageSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setLang('ar');
                onNotify('تم تغيير اللغة إلى العربية');
              }}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-4 text-sm font-extrabold transition-all ${
                lang === 'ar'
                  ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]'
                  : 'border-[#dcebe2] bg-[#f7fbf8] text-[#5d786a] hover:border-[#b7d6c4]'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>العربية (RTL)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLang('en');
                onNotify('Language switched to English');
              }}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-4 text-sm font-extrabold transition-all ${
                lang === 'en'
                  ? 'border-[#198754] bg-[#e8f5ee] text-[#0f5132]'
                  : 'border-[#dcebe2] bg-[#f7fbf8] text-[#5d786a] hover:border-[#b7d6c4]'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>English (LTR)</span>
            </button>
          </div>
        </section>

        {/* Reminder Threshold & Notifications Card */}
        <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 border-b border-[#e8f2ec] pb-3.5">
            <h2 className="text-[16px] font-bold text-[#0f5132]">
              {t.settings.alertsSection}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#5d786a]">
              {lang === 'ar'
                ? 'تُطبّق التغييرات فوراً على حالة «تنتهي قريباً» في لوحة المعلومات وعدّاد التنبيهات.'
                : 'Changes apply immediately to Expiring Soon status and notification badges.'}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <span className="mb-2 block text-[13px] font-semibold text-[#0f5132]">
                {t.settings.thresholdLabel}:
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {THRESHOLD_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleThresholdSelect(days)}
                    className={`min-h-[44px] rounded-xl border px-3 text-[13px] font-bold tabular-nums transition-colors ${
                      threshold === days
                        ? 'border-[#198754] bg-[#198754] text-white'
                        : 'border-[#dcebe2] bg-[#f7fbf8] text-[#0f5132] hover:bg-[#e8f5ee]'
                    }`}
                  >
                    {days} {lang === 'ar' ? (days <= 10 ? 'أيام' : 'يوماً') : 'days'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[#198754]" />
                <div>
                  <span className="block text-[13px] font-bold text-[#0f5132]">
                    {t.settings.enableAlerts}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[#5d786a]">
                    {lang === 'ar' ? 'حالة إذن المتصفح:' : 'Browser permission:'}{' '}
                    <strong className="text-[#0f2e20]">{permissionLabel}</strong>
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationsEnabled}
                  aria-label={t.settings.enableAlerts}
                  onClick={handleToggleNotifications}
                  className={`relative h-7 w-12 rounded-full transition-colors ${
                    notificationsEnabled ? 'bg-[#198754]' : 'bg-[#b7cbbd]'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-xs transition-all ${
                      notificationsEnabled ? 'end-1' : 'start-1'
                    }`}
                  />
                </button>

                {permissionState !== 'granted' && permissionState !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void handleRequestPermission()}
                    className="min-h-[40px] whitespace-nowrap rounded-xl border border-[#198754]/40 bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    {lang === 'ar' ? 'طلب إذن المتصفح' : 'Allow Alerts'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Profile Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8f2ec] pb-3.5">
            <div>
              <h2 className="text-[16px] font-bold text-[#0f5132]">{t.settings.profileSection}</h2>
              <p className="mt-0.5 text-[12px] text-[#5d786a]">
                {lang === 'ar'
                  ? 'تُستخدم تلقائياً في بطاقات المطالبة ونصوص شكاوى وزارة التجارة.'
                  : 'Auto-filled into warranty claims and Ministry of Commerce reports.'}
              </p>
            </div>
            {onOpenConsumerQR && (
              <button
                type="button"
                onClick={onOpenConsumerQR}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-[#0f5132] px-3.5 text-[12.5px] font-bold text-white transition hover:bg-[#0b3e26]"
              >
                <QrCode className="h-4 w-4 text-[#a7f3d0]" />
                <span>{lang === 'ar' ? 'رمزي الشخصي' : 'My Warranty QR'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profileName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                {t.settings.nameLabel}
              </label>
              <input
                id="profileName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="profileEmail" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                {t.settings.emailLabel}
              </label>
              <input
                id="profileEmail"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-start text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="profilePhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                {t.settings.phoneLabel}
              </label>
              <input
                id="profilePhone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-start font-mono text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="profileCity" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                {t.settings.cityLabel}
              </label>
              <input
                id="profileCity"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-[#e8f2ec] pt-4">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#198754] px-6 text-[13px] font-bold text-white transition-colors hover:bg-[#146c43]"
            >
              {t.settings.saveProfile}
            </button>
          </div>
        </form>
      </div>

      {/* Backup & Data management */}
      <div className="space-y-5 lg:col-span-5">
        <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-[16px] font-bold text-[#0f5132]">{t.settings.backupSection}</h2>
          <p className="mt-1 text-[12px] text-[#5d786a]">
            {lang === 'ar' ? (
              <>
                محفظتك الحالية تحتوي على{' '}
                <strong className="tabular-nums text-[#0f5132]">{warrantiesCount}</strong> ضمانات و{' '}
                <strong className="tabular-nums text-[#0f5132]">{claimsCount}</strong> مطالبات، مع حفظ
                ملفات الفواتير محلياً للعمل دون إنترنت.
              </>
            ) : (
              <>
                Your local vault holds{' '}
                <strong className="tabular-nums text-[#0f5132]">{warrantiesCount}</strong> warranties and{' '}
                <strong className="tabular-nums text-[#0f5132]">{claimsCount}</strong> claims saved offline.
              </>
            )}
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onExportJSON}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Download className="h-4 w-4 text-[#198754]" />
              <span>{t.settings.exportBackup}</span>
            </button>

            <button
              type="button"
              onClick={onExportCSV}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Download className="h-4 w-4 text-[#0f5132]" />
              <span>{t.warranties.exportCSV}</span>
            </button>

            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label={t.settings.importBackup}
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Upload className="h-4 w-4 text-[#3f5c4d]" />
              <span>{t.settings.importBackup}</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#b7dcc6] bg-[#f4faf6] p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#0f5132] text-white">
              <FileCode2 className="h-4.5 w-4.5 text-[#8fe4b8]" />
            </span>
            <div>
              <h3 className="text-[14px] font-extrabold text-[#0f5132]">
                {lang === 'ar' ? 'تصدير كود التطبيق الكامل' : 'Export Full Source Code'}
              </h3>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#4f6d5e]">
                {lang === 'ar'
                  ? 'حمّل كامل كود التطبيق مباشرة إلى جوالك أو جهازك بدون تحويل خارجي.'
                  : 'Download the full application source directly to your device.'}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={downloadingCode}
              onClick={() => void handleDownloadSourceFile('damani-smart-full-code.txt', false)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#0b3e26] disabled:opacity-60"
            >
              <Download className="h-4 w-4 text-[#8fe4b8]" />
              <span>
                {lang === 'ar'
                  ? 'تحميل الكود كنص واحد (.txt)'
                  : 'Download Full Code (.txt)'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={downloadingCode}
                onClick={() => void handleDownloadSourceFile('damani-smart-full-code.txt', true)}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee] disabled:opacity-60"
              >
                <Share2 className="h-3.5 w-3.5 text-[#198754]" />
                <span>{lang === 'ar' ? 'حفظ / مشاركة' : 'Save / Share'}</span>
              </button>

              <button
                type="button"
                disabled={downloadingCode}
                onClick={() => void handleDownloadSourceFile('damani-smart-project.zip', false)}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#b7dcc6] bg-white px-3 text-[12px] font-bold text-[#0f5132] hover:bg-[#e8f5ee] disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5 text-[#198754]" />
                <span>{lang === 'ar' ? 'أرشيف المشروع (.zip)' : 'Project Archive (.zip)'}</span>
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#f2d0d0] bg-[#fffafa] p-5">
          <h3 className="text-[14px] font-bold text-[#9c2a2a]">
            {lang === 'ar' ? 'إدارة وإعادة تعيين البيانات' : 'Data Reset Controls'}
          </h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c3535]">
            {lang === 'ar'
              ? 'ستظهر نافذة تأكيد قبل تنفيذ أي إجراء حذف أو استعادة.'
              : 'A confirmation prompt will appear before deleting or resetting data.'}
          </p>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onRequestResetDemoData}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#f4faf6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.settings.resetData}</span>
            </button>
            <button
              type="button"
              onClick={onRequestClearAllData}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c84b4b] px-3 text-[12px] font-semibold text-white hover:bg-[#a93b3b]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? 'مسح جميع البيانات' : 'Clear All Data'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
