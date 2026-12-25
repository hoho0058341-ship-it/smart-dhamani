import { useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Clock,
  MapPin,
  Phone,
  PlusCircle,
  Store,
  Trash2,
} from 'lucide-react';
import type { MerchantBranch } from '../../types/warranty';

interface MerchantBranchesTabProps {
  merchantName: string;
  branches: MerchantBranch[];
  onAddBranch: (branch: Omit<MerchantBranch, 'id' | 'merchantName'>) => void;
  onDeleteBranch: (branchId: string) => void;
  onSetMainBranch: (branchId: string) => void;
}

const SAUDI_CITIES = ['الرياض', 'جدة', 'الدمام', 'الخبر', 'مكة المكرمة', 'المدينة المنورة', 'تبوك', 'أبها', 'بريدة'];

export function MerchantBranchesTab({
  merchantName,
  branches,
  onAddBranch,
  onDeleteBranch,
  onSetMainBranch,
}: MerchantBranchesTabProps) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('الرياض');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [workingHours, setWorkingHours] = useState('يومياً 9:30 صباحاً – 11:00 مساءً');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !address.trim()) {
      setError('يرجى إدخال اسم الفرع والعنوان.');
      return;
    }
    onAddBranch({
      name: name.trim(),
      city,
      address: address.trim(),
      phone: phone.trim() || 'غير محدد',
      workingHours: workingHours.trim() || 'غير محدد',
      isMain: branches.length === 0,
    });
    setName('');
    setAddress('');
    setPhone('');
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f5ee] text-[#198754]">
            <PlusCircle className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">إضافة فرع جديد</h2>
            <p className="text-[12px] text-[#5d786a]">
              تظهر الفروع مباشرة في قائمة اختيار الفرع عند إصدار الضمانات الرقمية.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#f5c2c2] bg-[#fceeee] px-3.5 py-2.5 text-[13px] font-medium text-[#b42318]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="br-name" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
              اسم الفرع
            </label>
            <input
              id="br-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: فرع الدمام — الكورنيش"
              className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="br-city" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                المدينة
              </label>
              <select
                id="br-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
              >
                {SAUDI_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="br-phone" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                رقم الهاتف
              </label>
              <input
                id="br-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0138001122"
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-right font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="br-address" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
              العنوان التفصيلي
            </label>
            <input
              id="br-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الحي، الشارع، المعلم القريب"
              className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="br-hours" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
              أوقات العمل
            </label>
            <input
              id="br-hours"
              type="text"
              value={workingHours}
              onChange={(e) => setWorkingHours(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0f5132] px-4 text-[14px] font-bold text-white hover:bg-[#0b3d26]"
          >
            <PlusCircle className="h-4.5 w-4.5" />
            <span>إضافة الفرع</span>
          </button>
        </form>
      </section>

      <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-extrabold text-[#0f5132]">فروع {merchantName}</h2>
            <p className="text-[12px] text-[#5d786a]">{branches.length} فروع مفعّلة</p>
          </div>
        </div>

        {branches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c2dccd] bg-[#f7fbf8] px-4 py-12 text-center">
            <Store className="mx-auto mb-2.5 h-10 w-10 text-[#97bfa9]" />
            <p className="text-[14px] font-bold text-[#0f5132]">لم تُضف أي فروع بعد</p>
          </div>
        ) : (
          <div className="space-y-3">
            {branches.map((branch) => (
              <article
                key={branch.id}
                className="rounded-2xl border border-[#dcebe2] bg-[#fbfefd] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-extrabold text-[#0f2e20]">{branch.name}</h3>
                      {branch.isMain && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ee] px-2 py-0.5 text-[10.5px] font-bold text-[#146c43]">
                          <BadgeCheck className="h-3 w-3" />
                          <span>الفرع الرئيسي</span>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#5d786a]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#198754]" />
                      <span>
                        {branch.city} — {branch.address}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-4 text-[12px] text-[#4c695a]">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#198754]" />
                    <span className="font-mono" dir="ltr">
                      {branch.phone}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#198754]" />
                    <span>{branch.workingHours}</span>
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#e8f2ec] pt-2.5">
                  {!branch.isMain && (
                    <button
                      type="button"
                      onClick={() => onSetMainBranch(branch.id)}
                      className="rounded-lg border border-[#dcebe2] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
                    >
                      تعيين كرئيسي
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteBranch(branch.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-bold text-[#c84b4b] hover:bg-[#fceeee]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
