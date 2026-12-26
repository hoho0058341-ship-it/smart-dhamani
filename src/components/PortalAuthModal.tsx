import { Building2, LogOut, Store, User, X } from 'lucide-react';
import type { PortalRole, PortalSession } from '../types/warranty';
import { useLanguage } from '../i18n';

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

/**
 * Account switcher. Real sign-in (email / Google / phone OTP) happens on the
 * full auth screen backed by Firebase Auth; this modal only routes there or
 * signs the current real account out. No local/demo accounts exist anymore.
 */
export function PortalAuthModal({
  open,
  initialRole = 'merchant',
  currentSession,
  onClose,
  onOpenFullAuth,
  onLogout,
}: PortalAuthModalProps) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062215]/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">
              {isEn ? 'Your account' : 'حسابك'}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5d786a]">
              {currentSession
                ? isEn
                  ? `Signed in as ${currentSession.merchantName || currentSession.fullName || currentSession.email || currentSession.phone || ''}`
                  : `مسجّل دخولك باسم ${currentSession.merchantName || currentSession.fullName || currentSession.email || currentSession.phone || ''}`
                : isEn
                  ? 'Sign in with email, Google, or phone code.'
                  : 'سجّل دخولك بالبريد أو Google أو رمز الجوال.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f4faf6] text-[#0f5132]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onOpenFullAuth('consumer')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#198754] px-4 text-[14px] font-bold text-white hover:bg-[#146c43]"
          >
            <User className="h-4 w-4" />
            <span>{isEn ? 'Individuals sign-in' : 'دخول الأفراد'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenFullAuth('merchant')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-4 text-[14px] font-bold text-white hover:bg-[#0b3d26]"
          >
            <Store className="h-4 w-4" />
            <span>{isEn ? 'Business sign-in' : 'دخول الشركات'}</span>
          </button>
          {currentSession && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#f2d0d0] bg-[#fffafa] px-4 text-[13px] font-bold text-[#9c2a2a]"
            >
              <LogOut className="h-4 w-4" />
              <span>{isEn ? 'Sign out' : 'تسجيل الخروج'}</span>
            </button>
          )}
          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11.5px] font-semibold text-[#6c8276]">
            <Building2 className="h-3.5 w-3.5" />
            {isEn
              ? 'Your data is stored under your own account only.'
              : 'بياناتك محفوظة تحت حسابك أنت فقط.'}
          </p>
        </div>
        <span className="hidden">{initialRole}</span>
      </div>
    </div>
  );
}
