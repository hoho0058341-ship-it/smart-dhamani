import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { BellRing, Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { UserProfile } from '../types/warranty';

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
  onNotify,
}: SettingsViewProps) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);
  const [threshold, setThreshold] = useState(profile.warningThresholdDays);
  const [notificationsEnabled, setNotificationsEnabled] = useState(profile.notificationsEnabled);
  const [permissionState, setPermissionState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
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
    // Apply immediately so dashboard & statuses reflect it right away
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
      onNotify('متصفحك لا يدعم إشعارات النظام.', 'error');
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
        onNotify('تم تفعيل إذن إشعارات المتصفح بنجاح');
      } else {
        onNotify('لم يتم منح إذن الإشعارات من المتصفح.', 'error');
      }
    } catch {
      onNotify('تعذر طلب إذن الإشعارات حالياً.', 'error');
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
      ? 'مفعّل'
      : permissionState === 'denied'
        ? 'مرفوض'
        : permissionState === 'unsupported'
          ? 'غير مدعوم'
          : 'بانتظار الموافقة';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        {/* Reminder Threshold & Notifications Card */}
        <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-4 border-b border-[#e8f2ec] pb-3.5">
            <h2 className="text-[16px] font-bold text-[#0f5132]">
              فترة التذكير المسبق والإشعارات
            </h2>
            <p className="mt-0.5 text-[12px] text-[#5d786a]">
              تُطبّق التغييرات فوراً على حالة «تنتهي قريباً» في لوحة المعلومات وعدّاد التنبيهات.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <span className="mb-2 block text-[13px] font-semibold text-[#0f5132]">
                يبدأ تنبيه «ينتهي قريباً» قبل:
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
                    {days} {days <= 10 ? 'أيام' : 'يوماً'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[#198754]" />
                <div>
                  <span className="block text-[13px] font-bold text-[#0f5132]">
                    تفعيل الإشعارات التلقائية
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[#5d786a]">
                    حالة إذن المتصفح: <strong className="text-[#0f2e20]">{permissionLabel}</strong>
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationsEnabled}
                  aria-label="تفعيل أو إيقاف الإشعارات"
                  onClick={handleToggleNotifications}
                  className={`relative h-7 w-12 rounded-full transition-colors ${
                    notificationsEnabled ? 'bg-[#198754]' : 'bg-[#b7cbbd]'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-xs transition-all ${
                      notificationsEnabled ? 'left-1' : 'right-1'
                    }`}
                  />
                </button>

                {permissionState !== 'granted' && permissionState !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void handleRequestPermission()}
                    className="min-h-[40px] whitespace-nowrap rounded-xl border border-[#198754]/40 bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#e8f5ee]"
                  >
                    طلب إذن المتصفح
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
          <div className="mb-4 border-b border-[#e8f2ec] pb-3.5">
            <h2 className="text-[16px] font-bold text-[#0f5132]">بيانات الملف الشخصي</h2>
            <p className="mt-0.5 text-[12px] text-[#5d786a]">
              تُستخدم تلقائياً في بطاقات المطالبة ونصوص شكاوى وزارة التجارة.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profileName" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                الاسم الكامل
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
                البريد الإلكتروني
              </label>
              <input
                id="profileEmail"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-right text-[14px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="profilePhone" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                رقم الجوال
              </label>
              <input
                id="profilePhone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#dcebe2] bg-[#f7fbf8] px-3 py-2 text-right font-mono text-[13px] text-[#0f2e20] focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="profileCity" className="mb-1.5 block text-[13px] font-semibold text-[#0f5132]">
                المدينة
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
              حفظ بيانات الحساب
            </button>
          </div>
        </form>
      </div>

      {/* Backup & Data management */}
      <div className="space-y-5 lg:col-span-5">
        <section className="rounded-2xl border border-[#dcebe2] bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-[16px] font-bold text-[#0f5132]">النسخ الاحتياطي والبيانات</h2>
          <p className="mt-1 text-[12px] text-[#5d786a]">
            محفظتك الحالية تحتوي على{' '}
            <strong className="tabular-nums text-[#0f5132]">{warrantiesCount}</strong> ضمانات و{' '}
            <strong className="tabular-nums text-[#0f5132]">{claimsCount}</strong> مطالبات، مع حفظ
            ملفات الفواتير داخل <span className="font-mono">IndexedDB</span> للعمل دون إنترنت.
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onExportJSON}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Download className="h-4 w-4 text-[#198754]" />
              <span>تصدير نسخة احتياطية (JSON)</span>
            </button>

            <button
              type="button"
              onClick={onExportCSV}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Download className="h-4 w-4 text-[#0f5132]" />
              <span>تصدير جدول الضمانات (CSV / Excel)</span>
            </button>

            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="استيراد ملف نسخة احتياطية JSON"
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-semibold text-[#0f5132] transition-colors hover:bg-[#f4faf6]"
            >
              <Upload className="h-4 w-4 text-[#3f5c4d]" />
              <span>استيراد نسخة احتياطية (JSON)</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#f2d0d0] bg-[#fffafa] p-5">
          <h3 className="text-[14px] font-bold text-[#9c2a2a]">إدارة وإعادة تعيين البيانات</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c3535]">
            ستظهر نافذة تأكيد قبل تنفيذ أي إجراء حذف أو استعادة.
          </p>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onRequestResetDemoData}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#dcebe2] bg-white px-3 text-[12px] font-semibold text-[#0f5132] hover:bg-[#f4faf6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>بيانات تجريبية</span>
            </button>
            <button
              type="button"
              onClick={onRequestClearAllData}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c84b4b] px-3 text-[12px] font-semibold text-white hover:bg-[#a93b3b]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>مسح جميع البيانات</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
