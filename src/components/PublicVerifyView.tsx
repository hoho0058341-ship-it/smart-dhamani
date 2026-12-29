import { useEffect, useState } from 'react';
import { BadgeCheck, ShieldCheck, ShieldX } from 'lucide-react';
import { fetchPublicVerification, type PublicVerification } from '../services/cloudSync';

/**
 * Public warranty verification for ads (e.g. Haraj): shows ONLY status,
 * product type, brand, expiry date and the ZATCA badge. No seller or
 * buyer personal data exists in the published document at all.
 */
export function PublicVerifyView({ token }: { token: string }) {
  const [data, setData] = useState<PublicVerification | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');

  useEffect(() => {
    let active = true;
    void fetchPublicVerification(token)
      .then((found) => {
        if (!active) return;
        if (found) {
          setData(found);
          setState('ok');
        } else {
          setState('missing');
        }
      })
      .catch(() => active && setState('missing'));
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main dir="rtl" className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-[#f4faf6] p-5">
      <div className="w-full rounded-3xl border border-[#dcebe2] bg-white p-6 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-12 w-12 text-[#0f5132]" />
        <h1 className="mt-2 text-[19px] font-extrabold text-[#0f5132]">ضماني الذكي — التحقق من الضمان</h1>
        {state === 'loading' && <p className="mt-4 text-[13px] text-[#5d786a]">جارٍ التحقق…</p>}
        {state === 'missing' && (
          <div className="mt-4">
            <ShieldX className="mx-auto h-8 w-8 text-[#c84b4b]" />
            <p className="mt-2 text-[13px] font-bold text-[#9c2a2a]">رابط التحقق غير صالح أو حُذف.</p>
          </div>
        )}
        {state === 'ok' && data && (
          <dl className="mt-5 space-y-3 text-start text-[14px]">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#eef4f0] px-4 py-3">
              <dt className="font-bold text-[#5d786a]">حالة الضمان</dt>
              <dd className="font-extrabold text-[#0f5132]">{data.status || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#eef4f0] px-4 py-3">
              <dt className="font-bold text-[#5d786a]">نوع المنتج</dt>
              <dd className="font-extrabold text-[#0f5132]">{data.productType || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#eef4f0] px-4 py-3">
              <dt className="font-bold text-[#5d786a]">الماركة</dt>
              <dd className="font-extrabold text-[#0f5132]">{data.brand || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#eef4f0] px-4 py-3">
              <dt className="font-bold text-[#5d786a]">تاريخ الانتهاء</dt>
              <dd className="font-extrabold tabular-nums text-[#0f5132]">{data.expiryDate || '—'}</dd>
            </div>
            {data.zatcaVerified && (
              <p className="flex items-center justify-center gap-1.5 rounded-xl bg-[#e8f5ee] px-4 py-3 text-[13px] font-extrabold text-[#0f5132]">
                <BadgeCheck className="h-4 w-4 text-[#198754]" />
                فاتورة موثقة برمز ZATCA
              </p>
            )}
          </dl>
        )}
        <p className="mt-5 text-[11.5px] leading-relaxed text-[#5d786a]">
          تعرض هذه الصفحة حالة الضمان حسب بيانات صاحب الضمان فقط، دون أي بيانات شخصية للبائع أو المشتري، وليست شهادة رسمية من زاتكا أو وزارة التجارة.
        </p>
      </div>
    </main>
  );
}
