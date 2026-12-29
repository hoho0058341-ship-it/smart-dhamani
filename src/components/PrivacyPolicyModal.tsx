import { useState } from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';
import { useLanguage } from '../i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Actually deletes cloud data + auth account; throws coded errors. */
  onDeleteAccount: () => Promise<void>;
}

export function PrivacyPolicyModal({ open, onClose, onDeleteAccount }: Props) {
  const { lang } = useLanguage();
  const ar = lang === 'ar';
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!open) return null;

  const handleDelete = async () => {
    setBusy(true);
    setError('');
    try {
      await onDeleteAccount();
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      setError(
        code.includes('requires-recent-login')
          ? ar
            ? 'لحمايتك: سجّل خروجك ثم دخولك من جديد، وبعدها احذف الحساب مباشرة.'
            : 'For your protection: sign out, sign in again, then delete right away.'
          : ar
            ? 'تعذّر الحذف الآن. تحقق من الاتصال وحاول مجدداً.'
            : 'Deletion failed. Check your connection and try again.'
      );
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-3 sm:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-[17px] font-extrabold text-[#0f4c2c]">
            <ShieldCheck className="h-5 w-5 text-[#1b6b3e]" />
            {ar ? 'سياسة الخصوصية' : 'Privacy Policy'}
          </h2>
          <button type="button" onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'} className="grid h-9 w-9 place-items-center rounded-xl bg-[#eef4f0] text-[#0f4c2c]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5 text-[13px] leading-relaxed text-[#33513f]">
          <p>{ar
            ? 'بيانات جوالك وفواتيرك تُستخدم لتوثيق الضمان فقط: حفظ الضمان في حسابك، وتنبيهك قبل انتهائه، وتمكين نقل الضمان أو قبول فاتورة متجر عند طلبك.'
            : 'Your phone and invoice data are used only to document warranties: saving them in your account, expiry alerts, and warranty transfer or store-invoice acceptance when you ask.'}</p>
          <p>{ar
            ? 'لا نبيع بياناتك ولا نشاركها مع أطراف خارجية لأغراض تسويقية. كل مستخدم يرى بياناته فقط، وأرقام الجوال تظهر مموّهة في القوائم والتصدير.'
            : 'We never sell your data or share it with third parties for marketing. Each user sees only their own data, and phone numbers are masked in lists and exports.'}</p>
          <p>{ar
            ? 'صور الفواتير تبقى على جهازك في الخطة الحالية، وبيانات الضمان الأساسية تُحفظ في حسابك السحابي عند ضغطك «مزامنة الآن».'
            : 'Invoice photos stay on your device on the current plan; core warranty data is saved to your cloud account when you press “Sync now”.'}</p>
          <p>{ar
            ? 'وفق نظام حماية البيانات الشخصية (PDPL) يمكنك طلب حذف حسابك وبياناتك في أي وقت من الزر التالي، ويُنفَّذ الحذف فعلياً من حسابك السحابي وهذا الجهاز.'
            : 'Under the Saudi PDPL you may request deletion of your account and data at any time below; deletion is actually carried out from your cloud account and this device.'}</p>
        </div>

        <div className="mt-5 rounded-2xl border border-[#f2d0d0] bg-[#fffafa] p-4">
          <h3 className="text-[14px] font-extrabold text-[#9c2a2a]">
            {ar ? 'حذف الحساب والبيانات' : 'Delete account & data'}
          </h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7c3535]">
            {ar
              ? 'حذف نهائي لا يمكن التراجع عنه: ضماناتك ومطالباتك وبياناتك السحابية وحساب الدخول نفسه.'
              : 'Permanent and irreversible: your warranties, claims, cloud data and the sign-in account itself.'}
          </p>
          {error && <p className="mt-2 text-[12px] font-bold text-[#c84b4b]">{error}</p>}
          {!confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#c84b4b] px-4 text-[13px] font-extrabold text-white hover:bg-[#a93b3b]">
              <Trash2 className="h-4 w-4" />
              {ar ? 'حذف حسابي وبياناتي' : 'Delete my account & data'}
            </button>
          ) : (
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void handleDelete()} className="min-h-[44px] flex-1 rounded-xl bg-[#c84b4b] px-3 text-[13px] font-extrabold text-white disabled:opacity-60">
                {busy ? (ar ? 'جارٍ الحذف…' : 'Deleting…') : ar ? 'نعم، احذف نهائياً' : 'Yes, delete permanently'}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="min-h-[44px] flex-1 rounded-xl border border-[#dcebe2] bg-white px-3 text-[13px] font-bold text-[#0f4c2c]">
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
