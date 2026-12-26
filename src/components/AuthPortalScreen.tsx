import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  PlayCircle,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { PROMO_POSTER_URL, PROMO_VIDEO_URL, PROMO_VTT_URL } from './PromoVideoView';
import { LanguageToggleButton, useLanguage } from '../i18n';
import type {
  AccountAuthMode,
  PortalRole,
  PortalSession,
  StoredPortalAccount,
} from '../types/warranty';
import {
  hashPortalSecret,
  isLegacyPortalHash,
  verifyPortalSecret,
  loadPortalAccounts,
  savePortalAccounts,
} from '../utils/storage';

interface AuthPortalScreenProps {
  defaultRole?: PortalRole;
  defaultPhone?: string;
  defaultName?: string;
  defaultEmail?: string;
  warrantiesCount: number;
  onAuthenticated: (session: PortalSession) => void;
  onContinueAsGuest: () => void;
}

const SAUDI_CITIES: Array<{ ar: string; en: string }> = [
  { ar: 'الرياض', en: 'Riyadh' },
  { ar: 'جدة', en: 'Jeddah' },
  { ar: 'الدمام', en: 'Dammam' },
  { ar: 'مكة المكرمة', en: 'Makkah' },
  { ar: 'المدينة المنورة', en: 'Madinah' },
  { ar: 'الخبر', en: 'Khobar' },
  { ar: 'تبوك', en: 'Tabuk' },
  { ar: 'أبها', en: 'Abha' },
  { ar: 'بريدة', en: 'Buraydah' },
  { ar: 'أخرى', en: 'Other' },
];

export function AuthPortalScreen({
  defaultRole = 'consumer',
  defaultPhone = '0501234567',
  defaultName = '',
  defaultEmail = '',
  warrantiesCount,
  onAuthenticated,
  onContinueAsGuest,
}: AuthPortalScreenProps) {
  const { t, lang, dir, isRTL } = useLanguage();
  const isEn = lang === 'en';
  const defaultMerchantLabel = isEn ? 'Elite Electronics Store' : 'متجر النخبة للإلكترونيات';
  const defaultBranchLabel = isEn ? 'Riyadh — King Fahd Rd' : 'الرياض — طريق الملك فهد';
  const [role, setRole] = useState<PortalRole>(defaultRole);
  const [mode, setMode] = useState<AccountAuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  // Consumer fields
  const [consumerIdentifier, setConsumerIdentifier] = useState(defaultPhone);
  const [consumerName, setConsumerName] = useState(defaultName);
  const [consumerPhone, setConsumerPhone] = useState(defaultPhone);
  const [consumerEmail, setConsumerEmail] = useState(defaultEmail);
  const [consumerCity, setConsumerCity] = useState('الرياض');

  // Business fields
  const [merchantIdentifier, setMerchantIdentifier] = useState('4031000000');
  const [merchantName, setMerchantName] = useState(defaultMerchantLabel);
  const [merchantCR, setMerchantCR] = useState('4031000000');
  const [merchantBranch, setMerchantBranch] = useState(defaultBranchLabel);
  const [merchantPhone, setMerchantPhone] = useState('0114002200');
  const [merchantEmail, setMerchantEmail] = useState('warranty@elnokhba.sa');

  // Shared password
  const [password, setPassword] = useState('');

  const switchRole = (nextRole: PortalRole) => {
    setRole(nextRole);
    setError('');
    setPassword('');
    setShowPassword(false);
  };

  const switchMode = (nextMode: AccountAuthMode) => {
    setMode(nextMode);
    setError('');
  };

  const normalizeDigits = (value: string) => value.replace(/\s+/g, '').trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const accounts = loadPortalAccounts();
      const nowIso = new Date().toISOString();

      if (role === 'consumer') {
        if (mode === 'login') {
          const identifier = normalizeDigits(consumerIdentifier);
          if (!identifier) {
            setError(
              isEn
                ? 'Please enter your mobile number or email.'
                : 'يرجى إدخال رقم الجوال أو البريد الإلكتروني.'
            );
            return;
          }

          const existing = accounts.find(
            (acc) =>
              acc.role === 'consumer' &&
              (normalizeDigits(acc.phone) === identifier ||
                (acc.email && acc.email.toLowerCase() === identifier.toLowerCase()))
          );

          if (existing) {
            if (!password.trim()) {
              setError(
                isEn
                  ? 'Please enter the password for this account.'
                  : 'يرجى إدخال كلمة المرور الخاصة بهذا الحساب.'
              );
              return;
            }
            if (!(await verifyPortalSecret(password, existing.passwordHash))) {
              setError(
                isEn
                  ? 'Incorrect password. Please try again.'
                  : 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.'
              );
              return;
            }
            if (isLegacyPortalHash(existing.passwordHash)) {
              const upgraded = await hashPortalSecret(password);
              savePortalAccounts(
                accounts.map((a) => (a.id === existing.id ? { ...a, passwordHash: upgraded } : a))
              );
            }
            onAuthenticated({
              role: 'consumer',
              accountId: existing.id,
              fullName: existing.fullName || defaultName,
              phone: existing.phone,
              email: existing.email,
              city: existing.city || 'الرياض',
              rememberMe,
              isGuest: false,
              loggedInAt: nowIso,
            });
            return;
          }

          // Quick sign-in for first-time local phone entry
          if (password.trim().length > 0 && password.trim().length < 8) {
            setError(
              isEn
                ? 'Password must be at least 8 characters.'
                : 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
            );
            return;
          }

          const isEmail = identifier.includes('@');
          onAuthenticated({
            role: 'consumer',
            fullName: defaultName,
            phone: isEmail ? defaultPhone : identifier,
            email: isEmail ? identifier : consumerEmail || undefined,
            city: consumerCity,
            rememberMe,
            isGuest: false,
            loggedInAt: nowIso,
          });
          return;
        }

        // Consumer registration
        const cleanedName = consumerName.trim();
        const cleanedPhone = normalizeDigits(consumerPhone);
        if (!cleanedName) {
          setError(isEn ? 'Please enter your full name.' : 'يرجى إدخال الاسم الكامل.');
          return;
        }
        if (!cleanedPhone || cleanedPhone.length < 9) {
          setError(
            isEn
              ? 'Please enter a valid mobile number (e.g., 0501234567).'
              : 'يرجى إدخال رقم جوال صحيح (مثال: 0501234567).'
          );
          return;
        }
        if (password.trim().length < 8) {
          setError(
            isEn
              ? 'Please choose a password with at least 8 characters.'
              : 'يرجى اختيار كلمة مرور من 8 أحرف أو أرقام على الأقل.'
          );
          return;
        }

        const duplicate = accounts.find(
          (acc) => acc.role === 'consumer' && normalizeDigits(acc.phone) === cleanedPhone
        );
        if (duplicate) {
          setError(
            isEn
              ? 'This number is already registered. Switch to "Sign In" to continue.'
              : 'هذا الرقم مسجّل مسبقاً. بدّل إلى «تسجيل الدخول» للمتابعة.'
          );
          return;
        }

        const newAccount: StoredPortalAccount = {
          id: `usr-${Date.now()}`,
          role: 'consumer',
          fullName: cleanedName,
          phone: cleanedPhone,
          email: consumerEmail.trim() || undefined,
          city: consumerCity,
          passwordHash: await hashPortalSecret(password),
          createdAt: nowIso,
        };
        savePortalAccounts([newAccount, ...accounts]);

        onAuthenticated({
          role: 'consumer',
          accountId: newAccount.id,
          fullName: newAccount.fullName,
          phone: newAccount.phone,
          email: newAccount.email,
          city: newAccount.city,
          rememberMe,
          isGuest: false,
          loggedInAt: nowIso,
        });
        return;
      }

      // Merchant / Company Portal
      if (mode === 'login') {
        const identifier = normalizeDigits(merchantIdentifier);
        if (!identifier) {
          setError(
            isEn
              ? 'Please enter the CR number or official business email.'
              : 'يرجى إدخال رقم السجل التجاري أو البريد الإلكتروني للمنشأة.'
          );
          return;
        }

        const existing = accounts.find(
          (acc) =>
            acc.role === 'merchant' &&
            ((acc.merchantCR && normalizeDigits(acc.merchantCR) === identifier) ||
              (acc.email && acc.email.toLowerCase() === identifier.toLowerCase()))
        );

        if (existing) {
          if (!password.trim()) {
            setError(
              isEn
                ? 'Please enter the password for this business account.'
                : 'يرجى إدخال كلمة المرور الخاصة بحساب المنشأة.'
            );
            return;
          }
          if (!(await verifyPortalSecret(password, existing.passwordHash))) {
            setError(
              isEn
                ? 'Incorrect password. Please try again.'
                : 'كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.'
            );
            return;
          }
          if (isLegacyPortalHash(existing.passwordHash)) {
            const upgraded = await hashPortalSecret(password);
            savePortalAccounts(
              accounts.map((a) => (a.id === existing.id ? { ...a, passwordHash: upgraded } : a))
            );
          }
          onAuthenticated({
            role: 'merchant',
            accountId: existing.id,
            merchantName: existing.merchantName || defaultMerchantLabel,
            merchantCR: existing.merchantCR || identifier,
            branch: existing.branch,
            phone: existing.phone,
            email: existing.email,
            rememberMe,
            isGuest: false,
            loggedInAt: nowIso,
          });
          return;
        }

        if (password.trim().length > 0 && password.trim().length < 8) {
          setError(
            isEn
              ? 'Password must be at least 8 characters.'
              : 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
          );
          return;
        }

        const isEmail = identifier.includes('@');
        onAuthenticated({
          role: 'merchant',
          merchantName: merchantName.trim() || defaultMerchantLabel,
          merchantCR: isEmail ? merchantCR.trim() || '4031000000' : identifier,
          branch: merchantBranch.trim() || (isEn ? 'Riyadh' : 'الرياض'),
          phone: merchantPhone.trim(),
          email: isEmail ? identifier : merchantEmail.trim() || undefined,
          rememberMe,
          isGuest: false,
          loggedInAt: nowIso,
        });
        return;
      }

      // Company registration
      const cleanedCompany = merchantName.trim();
      const cleanedCR = normalizeDigits(merchantCR);
      if (!cleanedCompany) {
        setError(isEn ? 'Please enter the company or store name.' : 'يرجى إدخال اسم المنشأة أو الشركة.');
        return;
      }
      if (!cleanedCR || cleanedCR.length < 7) {
        setError(isEn ? 'Please enter a valid CR number.' : 'يرجى إدخال رقم سجل تجاري صحيح.');
        return;
      }
      if (password.trim().length < 8) {
        setError(
          isEn
            ? 'Please choose a password with at least 8 characters.'
            : 'يرجى اختيار كلمة مرور من 8 أحرف أو أرقام على الأقل.'
        );
        return;
      }

      const duplicate = accounts.find(
        (acc) =>
          acc.role === 'merchant' &&
          acc.merchantCR &&
          normalizeDigits(acc.merchantCR) === cleanedCR
      );
      if (duplicate) {
        setError(
          isEn
            ? 'This CR number is already registered. Switch to "Sign In" to continue.'
            : 'رقم السجل التجاري مسجّل مسبقاً. بدّل إلى «تسجيل الدخول» للمتابعة.'
        );
        return;
      }

      const newCompany: StoredPortalAccount = {
        id: `biz-${Date.now()}`,
        role: 'merchant',
        merchantName: cleanedCompany,
        merchantCR: cleanedCR,
        branch: merchantBranch.trim() || (isEn ? 'Main Branch' : 'الفرع الرئيسي'),
        phone: normalizeDigits(merchantPhone) || '0110000000',
        email: merchantEmail.trim() || undefined,
        passwordHash: await hashPortalSecret(password),
        createdAt: nowIso,
      };
      savePortalAccounts([newCompany, ...accounts]);

      onAuthenticated({
        role: 'merchant',
        accountId: newCompany.id,
        merchantName: newCompany.merchantName,
        merchantCR: newCompany.merchantCR,
        branch: newCompany.branch,
        phone: newCompany.phone,
        email: newCompany.email,
        rememberMe,
        isGuest: false,
        loggedInAt: nowIso,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemoConsumer = () => {
    onAuthenticated({
      role: 'consumer',
      fullName: defaultName || (isEn ? 'Mohammed Al-Saeed' : 'محمد السعيد'),
      phone: defaultPhone,
      email: defaultEmail || 'mohammed@email.com',
      city: 'الرياض',
      rememberMe: true,
      isGuest: false,
      loggedInAt: new Date().toISOString(),
    });
  };

  const handleQuickDemoMerchant = () => {
    onAuthenticated({
      role: 'merchant',
      merchantName: defaultMerchantLabel,
      merchantCR: '4031000000',
      branch: defaultBranchLabel,
      phone: '0114002200',
      email: 'warranty@elnokhba.sa',
      rememberMe: true,
      isGuest: false,
      loggedInAt: new Date().toISOString(),
    });
  };

  const inputAlign = isRTL ? 'text-right' : 'text-left';

  return (
    <div dir={dir} className="min-h-screen bg-[#f4faf6] text-[#0f2e20]">
      <div className="mx-auto grid min-h-screen max-w-[1280px] grid-cols-1 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-10 lg:p-8">
        {/* Brand & Value panel */}
        <section className="relative overflow-hidden bg-[#0f5132] px-5 pt-8 pb-14 text-white lg:flex lg:min-h-[680px] lg:flex-col lg:justify-between lg:rounded-[30px] lg:p-10 lg:shadow-[0_20px_50px_rgba(15,81,50,0.2)]">
          <div
            className="header-geo-pattern pointer-events-none absolute inset-0 opacity-[0.08]"
            aria-hidden="true"
          />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-sm">
                <img
                  src={`${import.meta.env.BASE_URL}logo-shield.png`}
                  alt={t.brandName}
                  className="h-10 w-10 object-contain"
                />
                <div className="text-start leading-tight">
                  <p className="text-[17px] font-extrabold text-[#0f5132]">{t.brandName}</p>
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#198754]">
                    {t.brandAlt}
                  </p>
                </div>
              </div>
              <LanguageToggleButton variant="header" className="min-h-[40px]" />
            </div>

            <h1 className="mt-6 text-[24px] font-extrabold leading-snug sm:text-[30px] lg:mt-10 lg:text-[34px]">
              {isEn ? 'Unified warranty vault' : 'بوابة موحّدة لحفظ الضمانات'}
              <span className="mt-1 block text-[#8fe4b8]">
                {isEn ? 'for Individuals & Businesses' : 'للأفراد والشركات'}
              </span>
            </h1>

            <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-[#d2ece0] sm:text-[15px]">
              {isEn
                ? 'Save invoices via ZATCA TLV QR scanning, lock serial numbers, transfer ownership, or sign in to the Business Portal to issue verified digital warranties.'
                : 'احفظ فواتيرك وضماناتك بمسح رمز ZATCA، أو ادخل من بوابة الشركات لإصدار ضمانات رقمية فورية تظهر مباشرة في حساب عميلك.'}
            </p>

            <button
              type="button"
              onClick={() => setPromoModalOpen(true)}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/12 px-4 text-[13.5px] font-bold text-white backdrop-blur-[2px] transition-colors hover:bg-white/20"
            >
              <PlayCircle className="h-5 w-5 text-[#8fe4b8]" />
              <span>{t.auth.watchPromo}</span>
            </button>
          </div>

          {/* Desktop trust highlights */}
          <div className="relative z-10 mt-8 hidden space-y-3 lg:block">
            <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur-[2px]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#198754] text-white">
                <User className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[14px] font-bold text-white">{t.auth.consumerTab}</h2>
                <p className="mt-0.5 text-[12.5px] text-[#cfead9]">{t.auth.consumerDesc}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur-[2px]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#0f5132]">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[14px] font-bold text-white">{t.auth.merchantTab}</h2>
                <p className="mt-0.5 text-[12.5px] text-[#cfead9]">{t.auth.merchantDesc}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 text-[12px] text-[#b9dec9]">
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-[#7ce0ab]" />
                <span>{isEn ? 'Offline-ready (PWA)' : 'يعمل دون إنترنت (PWA)'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <ShieldCheck className="h-4 w-4 text-[#7ce0ab]" />
                <span>
                  {isEn
                    ? `${warrantiesCount} warranties saved locally`
                    : `${warrantiesCount} ضمان محفوظ محلياً`}
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Auth Card */}
        <section className="relative z-20 -mt-8 px-4 pb-10 sm:px-6 lg:mt-0 lg:px-0 lg:pb-0">
          <div className="mx-auto w-full max-w-[490px] rounded-[24px] border border-[#dcebe2] bg-white p-5 shadow-[0_14px_40px_rgba(15,81,50,0.08)] sm:p-7">
            <div className="mb-5">
              <h2 className="text-[20px] font-extrabold text-[#0f5132]">
                {mode === 'login' ? t.auth.loginMode : t.auth.registerMode}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5d786a]">
                {role === 'consumer' ? t.auth.consumerDesc : t.auth.merchantDesc}
              </p>
            </div>

            {/* Primary Account Type Switcher */}
            <div
              role="tablist"
              aria-label={isEn ? 'Account type' : 'نوع الحساب'}
              className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#e8f5ee] p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={role === 'consumer'}
                onClick={() => switchRole('consumer')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 text-[13.5px] font-bold transition-all ${
                  role === 'consumer'
                    ? 'bg-[#198754] text-white shadow-sm'
                    : 'text-[#0f5132] hover:bg-white/75'
                }`}
              >
                <User className="h-4 w-4 shrink-0" />
                <span className="truncate">{isEn ? 'Individual' : 'أفراد (مستهلك)'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'merchant'}
                onClick={() => switchRole('merchant')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 text-[13.5px] font-bold transition-all ${
                  role === 'merchant'
                    ? 'bg-[#0f5132] text-white shadow-sm'
                    : 'text-[#0f5132] hover:bg-white/75'
                }`}
              >
                <Store className="h-4 w-4 shrink-0" />
                <span className="truncate">{isEn ? 'Business' : 'شركات (أعمال)'}</span>
              </button>
            </div>

            {/* Sub-toggle: تسجيل الدخول / إنشاء حساب */}
            <div className="mb-5 flex items-center gap-4 border-b border-[#e5f0ea] text-[13px] font-bold">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`border-b-2 pb-2.5 transition-colors ${
                  mode === 'login'
                    ? 'border-[#198754] text-[#0f5132]'
                    : 'border-transparent text-[#6c8276] hover:text-[#0f5132]'
                }`}
              >
                {t.auth.loginMode}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`border-b-2 pb-2.5 transition-colors ${
                  mode === 'register'
                    ? 'border-[#198754] text-[#0f5132]'
                    : 'border-transparent text-[#6c8276] hover:text-[#0f5132]'
                }`}
              >
                {t.auth.registerMode}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-medium text-[#b42318]"
              >
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              {role === 'consumer' && mode === 'login' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-consumer-identifier"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{isEn ? 'Mobile number or email' : 'رقم الجوال أو البريد الإلكتروني'}</span>
                    </label>
                    <input
                      id="auth-consumer-identifier"
                      type="text"
                      dir="ltr"
                      value={consumerIdentifier}
                      onChange={(e) => setConsumerIdentifier(e.target.value)}
                      placeholder={isEn ? '0501234567 or name@email.com' : '0501234567 أو name@email.com'}
                      className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] text-[#0f2e20] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                    />
                  </div>
                </>
              )}

              {role === 'consumer' && mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-consumer-name"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <User className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{t.auth.fullName}</span>
                    </label>
                    <input
                      id="auth-consumer-name"
                      type="text"
                      value={consumerName}
                      onChange={(e) => setConsumerName(e.target.value)}
                      placeholder={isEn ? 'e.g. Mohammed Al-Saeed' : 'مثال: محمد السعيد'}
                      className="min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="auth-consumer-phone"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.phone}</span>
                      </label>
                      <input
                        id="auth-consumer-phone"
                        type="tel"
                        dir="ltr"
                        value={consumerPhone}
                        onChange={(e) => setConsumerPhone(e.target.value)}
                        placeholder="0501234567"
                        className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-consumer-city"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.city}</span>
                      </label>
                      <select
                        id="auth-consumer-city"
                        value={consumerCity}
                        onChange={(e) => setConsumerCity(e.target.value)}
                        className="min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                      >
                        {SAUDI_CITIES.map((city) => (
                          <option key={city.ar} value={city.ar}>
                            {isEn ? city.en : city.ar}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-consumer-email"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{isEn ? 'Email (optional)' : 'البريد الإلكتروني (اختياري)'}</span>
                    </label>
                    <input
                      id="auth-consumer-email"
                      type="email"
                      dir="ltr"
                      value={consumerEmail}
                      onChange={(e) => setConsumerEmail(e.target.value)}
                      placeholder="name@email.com"
                      className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                    />
                  </div>
                </>
              )}

              {role === 'merchant' && mode === 'login' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-merchant-identifier"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <Building2 className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{isEn ? 'CR Number or Official Email' : 'رقم السجل التجاري أو البريد الرسمي'}</span>
                    </label>
                    <input
                      id="auth-merchant-identifier"
                      type="text"
                      dir="ltr"
                      value={merchantIdentifier}
                      onChange={(e) => setMerchantIdentifier(e.target.value)}
                      placeholder="4031000000"
                      className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-merchant-name-login"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <Store className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{t.auth.companyName}</span>
                    </label>
                    <input
                      id="auth-merchant-name-login"
                      type="text"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      placeholder={isEn ? 'e.g. Elite Electronics Store' : 'مثال: متجر النخبة للإلكترونيات'}
                      className="min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                    />
                  </div>
                </>
              )}

              {role === 'merchant' && mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-merchant-name"
                      className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                    >
                      <Store className="h-3.5 w-3.5 text-[#198754]" />
                      <span>{t.auth.companyName}</span>
                    </label>
                    <input
                      id="auth-merchant-name"
                      type="text"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      placeholder={isEn ? 'e.g. Elite Electronics' : 'مثال: شركة النخبة للإلكترونيات'}
                      className="min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="auth-merchant-cr"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <Building2 className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.crNumber}</span>
                      </label>
                      <input
                        id="auth-merchant-cr"
                        type="text"
                        dir="ltr"
                        value={merchantCR}
                        onChange={(e) => setMerchantCR(e.target.value)}
                        placeholder="4031000000"
                        className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-merchant-phone"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.phone}</span>
                      </label>
                      <input
                        id="auth-merchant-phone"
                        type="tel"
                        dir="ltr"
                        value={merchantPhone}
                        onChange={(e) => setMerchantPhone(e.target.value)}
                        placeholder="0114002200"
                        className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="auth-merchant-branch"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.branch}</span>
                      </label>
                      <input
                        id="auth-merchant-branch"
                        type="text"
                        value={merchantBranch}
                        onChange={(e) => setMerchantBranch(e.target.value)}
                        placeholder={isEn ? 'Riyadh — King Fahd Rd' : 'الرياض — طريق الملك فهد'}
                        className="min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-merchant-email"
                        className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                      >
                        <Mail className="h-3.5 w-3.5 text-[#198754]" />
                        <span>{t.auth.email}</span>
                      </label>
                      <input
                        id="auth-merchant-email"
                        type="email"
                        dir="ltr"
                        value={merchantEmail}
                        onChange={(e) => setMerchantEmail(e.target.value)}
                        placeholder="info@company.sa"
                        className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Password input */}
              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 flex items-center justify-between text-[13px] font-bold text-[#0f2e20]"
                >
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#198754]" />
                    <span>
                      {mode === 'login'
                        ? isEn
                          ? 'Password (optional for quick demo login)'
                          : 'كلمة المرور (اختيارية للدخول السريع)'
                        : t.auth.password}
                    </span>
                  </span>
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className={`min-h-[46px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] ps-3.5 pe-11 ${inputAlign} font-mono text-[14px] outline-none transition focus:border-[#198754] focus:bg-white focus:ring-2 focus:ring-[#198754]/20`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? isEn
                          ? 'Hide password'
                          : 'إخفاء كلمة المرور'
                        : isEn
                          ? 'Show password'
                          : 'إظهار كلمة المرور'
                    }
                    className="absolute top-1/2 end-2.5 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#5d786a] hover:bg-[#e8f5ee] hover:text-[#0f5132]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'login' && (
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#3f5c4d]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#b9d8c6] accent-[#198754]"
                  />
                  <span>{t.auth.rememberMe}</span>
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-bold text-white shadow-sm transition-colors disabled:opacity-60 ${
                  role === 'consumer'
                    ? 'bg-[#198754] hover:bg-[#146c43]'
                    : 'bg-[#0f5132] hover:bg-[#0b3d26]'
                }`}
              >
                {role === 'consumer' ? (
                  <User className="h-4.5 w-4.5" />
                ) : (
                  <Store className="h-4.5 w-4.5" />
                )}
                <span>{mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister}</span>
              </button>
            </form>

            {/* Quick demo / guest actions */}
            <div className="mt-5 space-y-2.5 border-t border-[#e8f2ec] pt-4">
              <p className="text-center text-[11.5px] font-semibold text-[#6c8276]">
                {t.auth.securityNote}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleQuickDemoConsumer}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#cce2d5] bg-[#f7fbf8] px-3 text-[12px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#198754]" />
                  <span>{t.auth.demoConsumer}</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickDemoMerchant}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#cce2d5] bg-[#f7fbf8] px-3 text-[12px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee]"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#0f5132]" />
                  <span>{t.auth.demoMerchant}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold text-[#5d786a] transition-colors hover:bg-[#f4faf6] hover:text-[#0f5132]"
              >
                <span>{t.auth.guestBrowse}</span>
                <ArrowLeft className={`h-3.5 w-3.5 ${isEn ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>
        </section>
      </div>

      {promoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Damani Smart Promo Video' : 'الفيديو التعريفي لتطبيق ضماني الذكي'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#062215]/80 p-4 backdrop-blur-xs"
          onClick={() => setPromoModalOpen(false)}
        >
          <div
            className="w-full max-w-[920px] overflow-hidden rounded-2xl border border-white/15 bg-[#0f5132] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-white sm:px-5">
              <div className="flex items-center gap-2">
                <PlayCircle className="h-5 w-5 text-[#8fe4b8]" />
                <span className="text-[14.5px] font-extrabold">
                  {t.nav.promo} — {t.brandName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                aria-label={t.nav.close}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <video
                controls
                autoPlay
                playsInline
                poster={PROMO_POSTER_URL}
                className="h-full w-full object-contain"
              >
                <source src={PROMO_VIDEO_URL} type="video/mp4" />
                <track
                  kind="captions"
                  src={PROMO_VTT_URL}
                  srcLang="ar"
                  label={isEn ? 'Arabic Captions' : 'الترجمة العربية'}
                />
              </video>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
