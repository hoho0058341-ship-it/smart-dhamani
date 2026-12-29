import { useEffect, useRef, useState, type FormEvent } from 'react';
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
import type { AccountAuthMode, PortalRole, PortalSession } from '../types/warranty';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '../firebase';
import { saveUserProfile } from '../services/cloudSync';
import { isSmsRegionNotAllowed, normalizeSaudiPhone } from '../utils/phoneAuth';
import { normalizeEmail } from '../utils/emailAuth';
import { getSiteBaseUrl } from '../utils/siteUrl';
import { GOOGLE_REDIRECT_FLAG, shouldFallbackToRedirect } from '../utils/googleAuth';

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
  defaultPhone = '',
  defaultName = '',
  defaultEmail = '',
  warrantiesCount,
  onAuthenticated,
}: AuthPortalScreenProps) {
  const { t, lang, dir, isRTL } = useLanguage();
  const isEn = lang === 'en';
  const defaultMerchantLabel = '';
  const defaultBranchLabel = '';
  const [role, setRole] = useState<PortalRole>(defaultRole);
  const [mode, setMode] = useState<AccountAuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorAction, setErrorAction] = useState<'register' | 'login' | 'website' | null>(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);

  // Consumer fields
  const [consumerIdentifier, setConsumerIdentifier] = useState(defaultPhone);
  const [consumerName, setConsumerName] = useState(defaultName);
  const [consumerPhone, setConsumerPhone] = useState(defaultPhone);
  const [consumerEmail, setConsumerEmail] = useState(defaultEmail);
  const [consumerCity, setConsumerCity] = useState('الرياض');

  // Business fields
  const [merchantIdentifier, setMerchantIdentifier] = useState('');
  const [merchantName, setMerchantName] = useState(defaultMerchantLabel);
  const [merchantCR, setMerchantCR] = useState('');
  const [merchantBranch, setMerchantBranch] = useState(defaultBranchLabel);
  const [merchantPhone, setMerchantPhone] = useState('');
  const [merchantEmail, setMerchantEmail] = useState('');

  // Shared password
  const [password, setPassword] = useState('');
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const switchRole = (nextRole: PortalRole) => {
    setRole(nextRole);
    setError('');
    setErrorAction(null);
    setPassword('');
    setShowPassword(false);
  };

  const switchMode = (nextMode: AccountAuthMode) => {
    setMode(nextMode);
    setError('');
    setErrorAction(null);
  };

  const normalizeDigits = (value: string) => value.replace(/\s+/g, '').trim();

  const authErrorMessage = (err: unknown): string => authErrorText(err);

  const authErrorText = (err: unknown): string => {
    const code = ((err as { code?: string })?.code || '').toLowerCase();
    const raw = (err as { message?: string })?.message || '';
    setErrorAction(null);
    if (code.includes('api-key')) {
      return isEn
        ? 'Firebase settings are not active yet. The app owner must finish Firebase setup first.'
        : 'إعدادات Firebase غير مفعّلة بعد. يلزم إكمال إعداد Firebase من لوحة التحكم أولاً.';
    }
    if (
      code.includes('billing-not-enabled') ||
      code.includes('quota-exceeded') ||
      code.includes('sms-quota')
    ) {
      return isEn
        ? 'The SMS code could not be sent. Sending phone codes may require upgrading Firebase to the Blaze plan. Use email or Google for now.'
        : 'لم يُرسل رمز الجوال. إرسال رموز الجوال قد يحتاج ترقية Firebase إلى خطة Blaze. استخدم البريد أو Google حالياً.';
    }
    if (isSmsRegionNotAllowed(code, raw)) {
      return isEn
        ? 'Phone codes are not enabled for Saudi Arabia yet in Firebase SMS region policy (Authentication, Settings, SMS region policy). Sign in with email or Google for now.'
        : 'رمز الجوال غير مفعّل للسعودية بعد في سياسة مناطق الرسائل في Firebase، رغم تفعيل دخول الجوال. ادخل بالبريد أو Google حالياً.';
    }
    if (code.includes('unauthorized-domain')) {
      return isEn
        ? 'Phone verification is not allowed from this app/domain yet. Open the website and sign in there, or use email here.'
        : 'تحقق الجوال غير مسموح من هذا التطبيق أو النطاق بعد. افتح الموقع وسجّل منه، أو ادخل بالبريد هنا.';
    }
    if (code.includes('operation-not-allowed')) {
      return isEn
        ? 'This sign-in method is not enabled yet in Firebase Console.'
        : 'طريقة الدخول هذه غير مفعّلة بعد في Firebase Console.';
    }
    if (code.includes('email-already-in-use') || code.includes('account-exists-with-different-credential')) {
      setErrorAction('login');
      return isEn
        ? 'This email already has an account. Go to Sign in and use your app password (not necessarily your Gmail password).'
        : 'هذا البريد له حساب أصلاً. انتقل إلى «تسجيل الدخول» واستخدم كلمة مرور التطبيق التي اخترتها عند الإنشاء، وليست كلمة مرور Gmail بالضرورة.';
    }
    if (
      code.includes('invalid-credential') ||
      code.includes('invalid-login-credentials') ||
      code.includes('wrong-password') ||
      code.includes('user-not-found') ||
      code.includes('invalid-password')
    ) {
      if (mode === 'login') setErrorAction('register');
      return isEn
        ? 'Wrong password, or your account was created with Google and has no password yet. Tap Create / forgot password below to get a link to set one, then sign in here.'
        : 'كلمة المرور غير صحيحة، أو حسابك أُنشئ بحساب Google فلا كلمة مرور له بعد. اضغط «إنشاء / نسيت كلمة المرور» بالأسفل ليصلك رابط تعيين كلمة مرور، ثم ادخل بها هنا.';
    }
    if (code.includes('weak-password')) {
      return isEn
        ? 'Password is too weak. Use at least 6 characters, preferably letters and numbers.'
        : 'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل، ويفضّل حروف وأرقام.';
    }
    if (code.includes('invalid-email') || code.includes('missing-email')) {
      return isEn ? 'Enter a valid email address.' : 'أدخل بريداً إلكترونياً صحيحاً.';
    }
    if (code.includes('missing-password')) {
      return isEn ? 'Please enter your password.' : 'يرجى إدخال كلمة المرور.';
    }
    if (code.includes('too-many-requests')) {
      return isEn
        ? 'Too many attempts. Wait a few minutes, then try again, or use Google sign-in.'
        : 'محاولات كثيرة. انتظر بضع دقائق ثم حاول، أو استخدم الدخول بحساب Google.';
    }
    if (code.includes('network-request-failed') || code.includes('network')) {
      return isEn
        ? 'No internet connection reached Firebase. Check your connection and try again.'
        : 'لم يصل الاتصال إلى Firebase. تحقق من الإنترنت ثم حاول مرة أخرى.';
    }
    if (code.includes('user-disabled')) {
      return isEn ? 'This account has been disabled.' : 'هذا الحساب موقوف.';
    }
    if (code.includes('invalid-phone-number') || code.includes('missing-phone-number')) {
      return isEn
        ? 'Enter a valid Saudi mobile number like 05xxxxxxxx.'
        : 'أدخل رقم جوال سعودي صحيح بصيغة 05xxxxxxxx.';
    }
    if (code.includes('invalid-verification-code')) {
      return isEn ? 'The code is incorrect. Check the SMS and enter it again.' : 'رمز التحقق غير صحيح. تأكد من الرسالة وأدخله من جديد.';
    }
    if (code.includes('code-expired') || code.includes('session-expired')) {
      return isEn ? 'The code has expired. Request a new code.' : 'انتهت صلاحية الرمز. اطلب رمزاً جديداً.';
    }
    if (code.includes('captcha-check-failed') || code.includes('invalid-app-credential') || code.includes('app-not-authorized')) {
      return isEn
        ? 'Phone verification could not start on this device/browser. Use email or Google sign-in instead.'
        : 'تعذّر بدء تحقق الجوال على هذا الجهاز أو المتصفح. استخدم الدخول بالبريد أو Google بدلاً منه.';
    }
    if (code.includes('popup-closed') || code.includes('cancelled-popup')) {
      return isEn ? 'Google sign-in was cancelled before it finished.' : 'تم إلغاء دخول Google قبل اكتماله.';
    }
    if (code.includes('popup-blocked')) {
      return isEn
        ? 'The browser blocked the Google sign-in window. Allow popups for this site, then try again.'
        : 'المتصفح حجب نافذة دخول Google. اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى.';
    }
    if (code.includes('internal-error')) {
      return isEn
        ? 'Google sign-in could not be completed in this browser. Try again, or sign in with your email and app password instead.'
        : 'تعذّر إكمال الدخول بحساب Google في هذا المتصفح. حاول مرة أخرى، أو ادخل ببريدك الإلكتروني وكلمة مرور التطبيق.';
    }
    if (code.includes('unauthorized-domain')) {
      return isEn
        ? 'This website domain is not authorized in Firebase yet.'
        : 'نطاق هذا الموقع غير مصرّح به في Firebase بعد.';
    }
    void raw;
    return isEn
      ? 'Sign-in could not be completed. Check your connection and try again, or use email sign-in.'
      : 'تعذّر إكمال تسجيل الدخول. تحقق من الاتصال وحاول مرة أخرى، أو ادخل بالبريد الإلكتروني.';
  };

  const finishAuth = async (user: FirebaseUser, extra: Partial<PortalSession> = {}) => {
    const session: PortalSession = {
      role,
      accountId: user.uid,
      fullName:
        role === 'consumer'
          ? extra.fullName || consumerName.trim() || user.displayName || undefined
          : undefined,
      merchantName:
        role === 'merchant' ? extra.merchantName || merchantName.trim() || undefined : undefined,
      merchantCR: role === 'merchant' ? extra.merchantCR || merchantCR.trim() || undefined : undefined,
      branch: role === 'merchant' ? extra.branch || merchantBranch.trim() || undefined : undefined,
      phone:
        extra.phone ||
        (role === 'consumer' ? consumerPhone.trim() : merchantPhone.trim()) ||
        user.phoneNumber ||
        undefined,
      email: extra.email || user.email || undefined,
      city: role === 'consumer' ? consumerCity : undefined,
      rememberMe,
      isGuest: false,
      loggedInAt: new Date().toISOString(),
    };
    try {
      await saveUserProfile(session);
    } catch {
      /* profile sync retries on next sign-in; auth itself succeeded */
    }
    onAuthenticated(session);
  };

  const isNativeApp = () =>
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        ?.isNativePlatform?.()
    );

  useEffect(() => {
    let cancelled = false;
    getRedirectResult(auth)
      .then(async (result) => {
        const wasRedirect = sessionStorage.getItem(GOOGLE_REDIRECT_FLAG) === '1';
        sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG);
        if (!cancelled && result?.user) {
          await finishAuth(result.user);
        } else if (!cancelled && wasRedirect) {
          // Redirect returned without a user (browser blocked the
          // cross-domain auth storage). Guide to the working email route
          // instead of silently doing nothing.
          setError(
            isEn
              ? 'Google sign-in did not complete in this browser. Sign in with your email and app password instead.'
              : 'لم يكتمل الدخول بحساب Google في هذا المتصفح. ادخل ببريدك الإلكتروني وكلمة مرور التطبيق بدلاً منه.'
          );
        }
      })
      .catch((err) => {
        sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG);
        if (!cancelled) setError(authErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
    // Run once on mount to complete a Google redirect sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogle = async () => {
    setError('');
    setErrorAction(null);
    if (isNativeApp()) {
      setErrorAction('website');
      setError(
        isEn
          ? 'Google sign-in does not work inside the installed app yet. Sign in with email here, or open the website and use Google there.'
          : 'دخول Google لا يعمل داخل التطبيق المثبّت بعد. ادخل بالبريد هنا، أو افتح الموقع واستخدم Google هناك.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        const result = await signInWithPopup(auth, provider);
        await finishAuth(result.user);
      } catch (err) {
        const code = ((err as { code?: string })?.code || '').toLowerCase();
        if (shouldFallbackToRedirect(code)) {
          // Mobile browsers often cannot complete the popup flow
          // (auth/internal-error); the redirect flow is the working route.
          sessionStorage.setItem(GOOGLE_REDIRECT_FLAG, '1');
          await signInWithRedirect(auth, provider);
          return;
        }
        throw err;
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const resetRecaptcha = () => {
    try { recaptchaRef.current?.clear(); } catch { /* already cleared */ }
    recaptchaRef.current = null;
    const container = document.getElementById('recaptcha-container');
    if (container) container.innerHTML = '';
  };

  const handleSendOtp = async () => {
    setError('');
    setErrorAction(null);
    const phone = normalizeSaudiPhone(otpPhone || consumerPhone || consumerIdentifier);
    if (!phone) {
      setError(isEn ? 'Enter a valid Saudi mobile number.' : 'أدخل رقم جوال سعودي صحيح (05xxxxxxxx).');
      return;
    }
    setSubmitting(true);
    try {
      if (!document.getElementById('recaptcha-container')) {
        throw Object.assign(new Error('recaptcha-container missing'), { code: 'auth/captcha-check-failed' });
      }
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
          size: 'invisible',
          'expired-callback': () => resetRecaptcha(),
        });
        await recaptchaRef.current.render();
      }
      confirmationRef.current = await signInWithPhoneNumber(auth, phone, recaptchaRef.current);
      setOtpPhone(phone);
      setOtpSent(true);
    } catch (err) {
      setError(authErrorMessage(err));
      resetRecaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setErrorAction(null);
    if (!confirmationRef.current || otpCode.trim().length < 6) {
      setError(isEn ? 'Enter the 6-digit code.' : 'أدخل رمز التحقق المكوّن من 6 أرقام.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await confirmationRef.current.confirm(otpCode.trim());
      await finishAuth(result.user, { phone: otpPhone });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };


  const handlePasswordReset = async () => {
    setError('');
    setErrorAction(null);
    const email = normalizeEmail(role === 'consumer' ? consumerIdentifier : merchantIdentifier);
    if (!email.includes('@')) {
      setError(isEn ? 'Enter your email above first.' : 'أدخل بريدك الإلكتروني بالأعلى أولاً.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setError(
        isEn
          ? 'We sent a link to your email to create/reset your app password. Open it, set a password, then sign in here with it. This also works if your account was created with Google.'
          : 'أرسلنا رابطاً إلى بريدك لإنشاء أو تغيير كلمة مرور التطبيق. افتحه وعيّن كلمة مرور، ثم ادخل بها هنا. هذا يعمل حتى لو أُنشئ حسابك بحساب Google.'
      );
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorAction(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const email = normalizeEmail(role === 'consumer' ? consumerEmail : merchantEmail);
        if (!email.includes('@')) {
          setError(isEn ? 'Enter a valid email.' : 'أدخل بريداً إلكترونياً صحيحاً.');
          return;
        }
        if (role === 'consumer' && !consumerName.trim()) {
          setError(isEn ? 'Please enter your full name.' : 'يرجى إدخال الاسم الكامل.');
          return;
        }
        if (role === 'merchant' && (!merchantName.trim() || merchantCR.trim().length < 7)) {
          setError(
            isEn
              ? 'Enter the business name and a valid CR number.'
              : 'أدخل اسم المنشأة ورقم سجل تجاري صحيح.'
          );
          return;
        }
        if (password.length < 6) {
          setError(isEn ? 'Password must be at least 6 characters.' : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
          return;
        }
        const result = await createUserWithEmailAndPassword(auth, email, password);
        const displayName = role === 'consumer' ? consumerName.trim() : merchantName.trim();
        if (displayName) await updateProfile(result.user, { displayName }).catch(() => undefined);
        await finishAuth(result.user, { email });
        return;
      }
      const identifier = normalizeEmail(role === 'consumer' ? consumerIdentifier : merchantIdentifier);
      if (!identifier.includes('@')) {
        setError(
          isEn
            ? 'Enter your email here, or use phone code sign-in below.'
            : 'أدخل بريدك الإلكتروني هنا، أو استخدم دخول رمز الجوال بالأسفل.'
        );
        return;
      }
      if (!password) {
        setError(isEn ? 'Please enter your password.' : 'يرجى إدخال كلمة المرور.');
        return;
      }
      const result = await signInWithEmailAndPassword(auth, identifier, password);
      await finishAuth(result.user, { email: identifier });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputAlign = isRTL ? 'text-right' : 'text-left';

  return (
    <div dir={dir} className="min-h-screen bg-[#f4faf6] text-[#0f2e20]">
      <div className="mx-auto grid min-h-screen max-w-[1280px] grid-cols-1 lg:grid-cols-[1.02fr_1fr] lg:items-center lg:gap-10 lg:p-8">
        {/* Brand & Value panel */}
        <section className="relative overflow-hidden safe-top-auth bg-[#0f5132] px-5 pt-8 pb-14 text-white lg:flex lg:min-h-[680px] lg:flex-col lg:justify-between lg:rounded-[30px] lg:p-10 lg:shadow-[0_20px_50px_rgba(15,81,50,0.2)]">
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
          <div className="mx-auto w-full max-w-[490px] rounded-[24px] border border-[#dcebe2] bg-white p-4 min-[431px]:p-5 shadow-[0_14px_40px_rgba(15,81,50,0.08)] sm:p-7">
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
                <p>{error}</p>
                {errorAction === 'register' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (role === 'consumer') setConsumerEmail(consumerIdentifier.trim());
                      else setMerchantEmail(merchantIdentifier.trim());
                      setPassword('');
                      switchMode('register');
                    }}
                    className="mt-2.5 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#198754] px-4 text-[13.5px] font-bold text-white hover:bg-[#146c43]"
                  >
                    {isEn ? 'Create account with this email' : 'إنشاء حساب بهذا البريد'}
                  </button>
                )}
                {errorAction === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (role === 'consumer') setConsumerIdentifier(consumerEmail.trim());
                      else setMerchantIdentifier(merchantEmail.trim());
                      setPassword('');
                      switchMode('login');
                    }}
                    className="mt-2.5 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#198754] px-4 text-[13.5px] font-bold text-white hover:bg-[#146c43]"
                  >
                    {isEn ? 'Go to Sign in' : 'الانتقال إلى تسجيل الدخول'}
                  </button>
                )}
                {errorAction === 'website' && (
                  <button
                    type="button"
                    onClick={() =>
                      window.open(getSiteBaseUrl(), '_system')
                    }
                    className="mt-2.5 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#198754] px-4 text-[13.5px] font-bold text-white hover:bg-[#146c43]"
                  >
                    {isEn ? 'Open the website' : 'فتح الموقع'}
                  </button>
                )}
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
                      <span>{isEn ? 'Email' : 'البريد الإلكتروني'}</span>
                    </label>
                    <input
                      id="auth-consumer-identifier"
                      type="text"
                      dir="ltr"
                      value={consumerIdentifier}
                      onChange={(e) => { setConsumerIdentifier(e.target.value); setError(''); setErrorAction(null); }}
                      placeholder="name@email.com"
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
                      placeholder={isEn ? 'Your full name' : 'اسمك الكامل'}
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
                        placeholder="05xxxxxxxx"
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
                      <span>{isEn ? 'Email' : 'البريد الإلكتروني'}</span>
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
                      <span>{isEn ? 'Official business email' : 'البريد الرسمي للمنشأة'}</span>
                    </label>
                    <input
                      id="auth-merchant-identifier"
                      type="text"
                      dir="ltr"
                      value={merchantIdentifier}
                      onChange={(e) => setMerchantIdentifier(e.target.value)}
                      placeholder={isEn ? "CR number" : "رقم السجل التجاري"}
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
                      placeholder={isEn ? 'Business name' : 'اسم المنشأة'}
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
                      placeholder={isEn ? 'Business name' : 'اسم المنشأة'}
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
                        placeholder={isEn ? "CR number" : "رقم السجل التجاري"}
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
                        placeholder="05xxxxxxxx"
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
                        placeholder={isEn ? 'Branch / city' : 'الفرع / المدينة'}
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
                      {t.auth.password}
                    </span>
                  </span>
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); setErrorAction(null); }}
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

              {mode === 'login' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handlePasswordReset()}
                  className="text-[12.5px] font-bold text-[#198754] underline underline-offset-2 disabled:opacity-60"
                >
                  {isEn ? 'Create / forgot password' : 'إنشاء / نسيت كلمة المرور'}
                </button>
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

            {/* Real sign-in alternatives: Google + phone OTP */}
            <div className="mt-5 space-y-2.5 border-t border-[#e8f2ec] pt-4">
              <p className="text-center text-[11.5px] font-semibold text-[#6c8276]">
                {t.auth.securityNote}
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogle()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#cce2d5] bg-white px-3 text-[13px] font-bold text-[#0f5132] transition-colors hover:bg-[#e8f5ee] disabled:opacity-60"
              >
                <span aria-hidden="true" className="text-[16px] font-extrabold">G</span>
                <span>{isEn ? 'Continue with Google' : 'المتابعة بحساب Google'}</span>
              </button>
              <div className="rounded-xl border border-[#e8f2ec] bg-[#f7fbf8] p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-[#0f5132]">
                  <Phone className="h-3.5 w-3.5 text-[#198754]" />
                  {isEn ? 'Sign in with mobile code (OTP)' : 'الدخول برمز الجوال (OTP)'}
                </p>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    dir="ltr"
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    placeholder="05xxxxxxxx"
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#c2dccd] bg-white px-3 font-mono text-[14px] outline-none focus:border-[#198754]"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSendOtp()}
                    className="min-h-[44px] shrink-0 rounded-xl bg-[#198754] px-4 text-[13px] font-bold text-white hover:bg-[#146c43] disabled:opacity-60"
                  >
                    {otpSent ? (isEn ? 'Resend' : 'إعادة إرسال') : isEn ? 'Send code' : 'إرسال الرمز'}
                  </button>
                </div>
                {otpSent && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="------"
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#c2dccd] bg-white px-3 text-center font-mono text-[16px] tracking-[0.3em] outline-none focus:border-[#198754]"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleVerifyOtp()}
                      className="min-h-[44px] shrink-0 rounded-xl bg-[#0f5132] px-4 text-[13px] font-bold text-white hover:bg-[#0b3d26] disabled:opacity-60"
                    >
                      {isEn ? 'Verify' : 'تحقق ودخول'}
                    </button>
                  </div>
                )}
                <div id="recaptcha-container" />
              </div>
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
