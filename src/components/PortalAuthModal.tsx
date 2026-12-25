import { useEffect, useState, type FormEvent } from 'react';
import { Building2, LogOut, Phone, Store, User, X } from 'lucide-react';
import type { PortalRole, PortalSession } from '../types/warranty';

interface PortalAuthModalProps {
  open: boolean;
  initialRole?: PortalRole;
  currentSession: PortalSession | null;
  defaultPhone?: string;
  defaultName?: string;
  onClose: () => void;
  onLogin: (session: PortalSession) => void;
  onOpenFullAuth: (role: PortalRole) => void;
  onLogout?: () => void;
}

export function PortalAuthModal({
  open,
  initialRole = 'merchant',
  currentSession,
  defaultPhone = '0501234567',
  defaultName = 'محمد السعيد',
  onClose,
  onLogin,
  onOpenFullAuth,
  onLogout,
}: PortalAuthModalProps) {
  const [role, setRole] = useState<PortalRole>(initialRole);
  const [consumerName, setConsumerName] = useState(
    currentSession?.fullName || defaultName || 'محمد السعيد'
  );
  const [consumerPhone, setConsumerPhone] = useState(
    currentSession?.phone || defaultPhone || '0501234567'
  );
  const [merchantName, setMerchantName] = useState(
    currentSession?.merchantName || 'متجر النخبة للإلكترونيات'
  );
  const [merchantCR, setMerchantCR] = useState(currentSession?.merchantCR || '4031000000');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setRole(initialRole);
    setError('');
    if (currentSession?.fullName) setConsumerName(currentSession.fullName);
    if (currentSession?.phone) setConsumerPhone(currentSession.phone);
    if (currentSession?.merchantName) setMerchantName(currentSession.merchantName);
    if (currentSession?.merchantCR) setMerchantCR(currentSession.merchantCR);
  }, [open, initialRole, currentSession]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const nowIso = new Date().toISOString();

    if (role === 'consumer') {
      const cleanedPhone = consumerPhone.trim();
      if (!cleanedPhone) {
        setError('يرجى إدخال رقم الجوال');
        return;
      }
      onLogin({
        role: 'consumer',
        fullName: consumerName.trim() || defaultName,
        phone: cleanedPhone,
        isGuest: false,
        rememberMe: true,
        loggedInAt: nowIso,
      });
    } else {
      const cleanedName = merchantName.trim();
      if (!cleanedName) {
        setError('يرجى إدخال اسم الشركة أو المتجر');
        return;
      }
      onLogin({
        role: 'merchant',
        merchantName: cleanedName,
        merchantCR: merchantCR.trim() || '4031000000',
        branch: currentSession?.branch || 'الرياض',
        isGuest: false,
        rememberMe: true,
        loggedInAt: nowIso,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-auth-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-[460px] overflow-hidden rounded-[22px] border border-[#dcebe2] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden bg-[#0f5132] px-5 py-5 text-white">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="absolute top-4 left-4 z-10 grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="relative z-10 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-white p-1 shadow-sm">
              <img
                src={`${import.meta.env.BASE_URL}logo-shield.png`}
                alt="شعار ضماني الذكي"
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <h2 id="portal-auth-title" className="text-[18px] font-extrabold">
                تسجيل الدخول — أفراد وشركات
              </h2>
              <p className="text-[12px] text-[#c6e8d5]">
                بدّل بسرعة بين حساب المستهلك وبوابة الشركات
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5">
          {/* Role segmented tabs */}
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#e8f5ee] p-1.5">
            <button
              type="button"
              onClick={() => {
                setRole('consumer');
                setError('');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-[13.5px] font-bold transition-all ${
                role === 'consumer'
                  ? 'bg-[#198754] text-white shadow-sm'
                  : 'text-[#0f5132] hover:bg-white/70'
              }`}
            >
              <User className="h-4 w-4" />
              <span>أفراد (مستهلك)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('merchant');
                setError('');
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-[13.5px] font-bold transition-all ${
                role === 'merchant'
                  ? 'bg-[#0f5132] text-white shadow-sm'
                  : 'text-[#0f5132] hover:bg-white/70'
              }`}
            >
              <Store className="h-4 w-4" />
              <span>شركات (أعمال)</span>
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-medium text-[#b42318]">
              {error}
            </div>
          )}

          {role === 'consumer' ? (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="portal-consumer-name"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <User className="h-3.5 w-3.5 text-[#198754]" />
                  <span>الاسم</span>
                </label>
                <input
                  id="portal-consumer-name"
                  type="text"
                  value={consumerName}
                  onChange={(e) => setConsumerName(e.target.value)}
                  placeholder="محمد السعيد"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] text-[#0f2e20] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="portal-consumer-phone"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#198754]" />
                  <span>رقم الجوال</span>
                </label>
                <input
                  id="portal-consumer-phone"
                  type="tel"
                  dir="ltr"
                  value={consumerPhone}
                  onChange={(e) => setConsumerPhone(e.target.value)}
                  placeholder="0501234567"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-right font-mono text-[14px] text-[#0f2e20] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                />
              </div>
              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#146c43]"
              >
                <User className="h-4 w-4" />
                <span>دخول الأفراد</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="portal-merchant-name"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Store className="h-3.5 w-3.5 text-[#198754]" />
                  <span>اسم الشركة / المتجر</span>
                </label>
                <input
                  id="portal-merchant-name"
                  type="text"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="مثال: متجر النخبة للإلكترونيات"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] text-[#0f2e20] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="portal-merchant-cr"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#198754]" />
                  <span>رقم السجل التجاري</span>
                </label>
                <input
                  id="portal-merchant-cr"
                  type="text"
                  dir="ltr"
                  value={merchantCR}
                  onChange={(e) => setMerchantCR(e.target.value)}
                  placeholder="4031000000"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-right font-mono text-[14px] text-[#0f2e20] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                />
              </div>
              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#0b3d26]"
              >
                <Store className="h-4 w-4" />
                <span>دخول بوابة الشركات</span>
              </button>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e8f2ec] pt-3.5">
            <button
              type="button"
              onClick={() => onOpenFullAuth(role)}
              className="text-[12.5px] font-bold text-[#198754] hover:underline"
            >
              فتح صفحة التسجيل الكاملة / حساب جديد
            </button>

            {currentSession && !currentSession.isGuest && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-bold text-[#c84b4b] hover:bg-[#fceeee]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
