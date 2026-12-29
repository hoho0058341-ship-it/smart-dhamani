import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX } from 'lucide-react';
import { fetchPublicVerification, type PublicVerification } from '../services/cloudSync';

/**
 * Public warranty verification: shows ONLY establishment, product,
 * warranty status and expiry date. No personal or invoice data exists
 * in the published document at all.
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

  const rows = data
    ? [
        { label: 'المنشأة', value: data.store },
        { label: 'المنتج', value: data.product },
        { label: 'حالة الضمان', value: data.status },
        { label: 'تاريخ الانتهاء', value: data.expiryDate },
      ]
    : [];

  return (
    <main dir="rtl" className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-[#f4f7f5] p-5">
      <div className="w-full rounded-3xl border border-[#dcebe2] bg-white p-6 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-12 w-12 text-[#0f4c2c]" />
        <h1 className="mt-2 text-[19px] font-extrabold text-[#0f4c2c]">ضماني الذكي — التحقق من الضمان</h1>
        {state === 'loading' && <p className="mt-4 text-[13px] text-[#5d786a]">جارٍ التحقق…</p>}
        {state === 'missing' && (
          <div className="mt-4">
            <ShieldX className="mx-auto h-8 w-8 text-[#c84b4b]" />
            <p className="mt-2 text-[13px] font-bold text-[#9c2a2a]">رابط التحقق غير صالح أو حُذف.</p>
          </div>
        )}
        {state === 'ok' && data && (
          <dl className="mt-5 space-y-3 text-start text-[14px]">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl bg-[#eef4f0] px-4 py-3">
                <dt className="shrink-0 font-bold text-[#5d786a]">{row.label}</dt>
                <dd className="min-w-0 break-words text-end font-extrabold tabular-nums text-[#0f4c2c]">{row.value || '—'}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-5 text-[11.5px] leading-relaxed text-[#5d786a]">
          تعرض هذه الصفحة المنشأة والمنتج وحالة الضمان وتاريخ انتهائه فقط، دون أي بيانات شخصية أو أرقام فواتير، وليست شهادة رسمية من زاتكا أو وزارة التجارة.
        </p>
      </div>
    </main>
  );
}
