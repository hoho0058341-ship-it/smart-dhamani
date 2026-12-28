import { useState, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  Download,
  Globe,
  Mail,
  MessageCircle,
  Phone,
  ReceiptText,
  ShieldCheck,
  Store,
} from 'lucide-react';
import type {
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  PortalSession,
  Warranty,
} from '../../types/warranty';
import { triggerFileDownload } from '../../utils/storage';
import { useLanguage } from '../../i18n';
import { SettingsGearIcon, StoreIcon } from '../AppIcons';
import { normalizeSaudiPhone } from '../../utils/phoneAuth';

interface MerchantSettingsTabProps {
  session: PortalSession;
  settings: MerchantSettings;
  warranties: Warranty[];
  offers: MerchantOffer[];
  branches: MerchantBranch[];
  onSaveSession: (next: PortalSession) => void;
  onSaveSettings: (next: MerchantSettings) => void;
  onNotify: (msg: string) => void;
  onOpenPrivacy?: () => void;
}

export function MerchantSettingsTab({
  session,
  settings,
  warranties,
  offers,
  branches,
  onSaveSession,
  onSaveSettings,
  onNotify,
  onOpenPrivacy,
}: MerchantSettingsTabProps) {
  const { lang, formatDuration } = useLanguage();
  const isEn = lang === 'en';

  const [merchantName, setMerchantName] = useState(
    session.merchantName || (isEn ? 'My business' : 'منشأتي')
  );
  const [merchantCR, setMerchantCR] = useState(session.merchantCR || '');
  const [vatNumber, setVatNumber] = useState(settings.vatNumber);
  const [logoTagline, setLogoTagline] = useState(settings.logoTagline);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone || session.phone || '');
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail || session.email || '');
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [website, setWebsite] = useState(settings.website);
  const [city, setCity] = useState(settings.city || session.city || '');
  const [address, setAddress] = useState(settings.address || '');

  const [defaultWarrantyMonths, setDefaultWarrantyMonths] = useState(
    String(settings.defaultWarrantyMonths)
  );
  const [autoReturnWindowDays, setAutoReturnWindowDays] = useState(
    String(settings.autoReturnWindowDays)
  );
  const [autoNotifyExpiringDays, setAutoNotifyExpiringDays] = useState(
    String(settings.autoNotifyExpiringDays)
  );
  const [autoNotifyOnIssue, setAutoNotifyOnIssue] = useState(settings.autoNotifyOnIssue);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoicePrefix);
  const [receiptFooterNote, setReceiptFooterNote] = useState(settings.receiptFooterNote);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!merchantName.trim()) { onNotify(isEn ? 'Enter the business name first, then save.' : 'أدخل اسم المنشأة أولاً ثم احفظ.'); return; }

    onSaveSession({
      ...session,
      merchantName: merchantName.trim(),
      merchantCR: merchantCR.trim(),
      city: city.trim() || undefined,
      phone: normalizeSaudiPhone(supportPhone) || supportPhone.trim(),
      email: supportEmail.trim() || undefined,
    });

    onSaveSettings({
      defaultWarrantyMonths: Math.max(1, Number(defaultWarrantyMonths) || 24),
      autoReturnWindowDays: Math.max(0, autoReturnWindowDays.trim() === '' ? 7 : Number(autoReturnWindowDays) || 0),
      autoNotifyExpiringDays: Math.max(1, Number(autoNotifyExpiringDays) || 30),
      autoNotifyOnIssue,
      vatNumber: vatNumber.trim(),
      invoicePrefix: invoicePrefix.trim() || 'INV-',
      receiptFooterNote: receiptFooterNote.trim(),
      supportEmail: supportEmail.trim(),
      supportPhone: normalizeSaudiPhone(supportPhone) || supportPhone.trim(),
      city: city.trim(),
      address: address.trim(),
      whatsappNumber: whatsappNumber.trim(),
      website: website.trim(),
      logoTagline: logoTagline.trim(),
    });

    setSaved(true);
    onNotify(
      isEn ? 'All business settings saved successfully' : 'تم حفظ جميع إعدادات المنشأة بنجاح'
    );
    window.setTimeout(() => setSaved(false), 3000);
  };

  const handleExportAllJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      company: {
        name: merchantName,
        cr: merchantCR,
        vatNumber,
        settings,
      },
      branches,
      warranties,
      offers,
    };
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `merchant-backup-${Date.now()}.json`,
      'application/json;charset=utf-8'
    );
    onNotify(
      isEn ? 'Business JSON backup exported successfully' : 'تم تصدير النسخة الاحتياطية للشركة بنجاح'
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-[#b4dcc7] bg-[#e8f5ee] px-4 py-3 text-[13px] font-bold text-[#0f5132]">
          <CheckCircle2 className="h-4.5 w-4.5 text-[#198754]" />
          <span>
            {isEn
              ? 'Settings saved and applied to newly issued warranties.'
              : 'تم حفظ الإعدادات وتطبيقها على الضمانات الجديدة.'}
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Identity & ZATCA Info */}
        <section className="dhamani-card border border-[#dcebe2] bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
              <StoreIcon className="h-11 w-11" />
            </span>
            <div>
              <h2 className="text-[16px] font-extrabold text-[#0f5132]">
                {isEn ? 'Identity & Tax Details' : 'الهوية والبيانات الضريبية'}
              </h2>
              <p className="text-[12px] text-[#5d786a]">
                {isEn
                  ? 'Displayed on warranty certificates and customer offers'
                  : 'تظهر على بطاقات الضمان والعروض المرسلة'}
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Company / Store Name' : 'اسم الشركة / المتجر'}
              </label>
              <input
                id="set-name"
                type="text"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-cr"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'CR Number' : 'السجل التجاري'}</span>
                </label>
                <input
                  id="set-cr"
                  type="text"
                  dir="ltr"
                  value={merchantCR}
                  onChange={(e) => setMerchantCR(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="set-vat"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <ReceiptText className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'VAT Number (ZATCA)' : 'الرقم الضريبي (ZATCA)'}</span>
                </label>
                <input
                  id="set-vat"
                  type="text"
                  dir="ltr"
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value)}
                  placeholder="310456789000003"
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-tagline" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Short Tagline / Bio' : 'نبذة / وصف مختصر'}
              </label>
              <input
                id="set-tagline"
                type="text"
                value={logoTagline}
                onChange={(e) => setLogoTagline(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="set-city" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">{isEn ? 'City' : 'المدينة'}</label>
                <input id="set-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder={isEn ? 'Riyadh' : 'الرياض'} className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white" />
              </div>
              <div>
                <label htmlFor="set-address" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">{isEn ? 'Short Address' : 'العنوان المختصر'}</label>
                <input id="set-address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={isEn ? 'District, street' : 'الحي، الشارع'} className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-[14px] outline-none focus:border-[#198754] focus:bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-phone"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'Support Phone' : 'هاتف الدعم الفني'}</span>
                </label>
                <input
                  id="set-phone"
                  type="tel"
                  dir="ltr"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="set-wa"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'Support WhatsApp' : 'واتساب خدمة العملاء'}</span>
                </label>
                <input
                  id="set-wa"
                  type="tel"
                  dir="ltr"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-email"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'Official Email' : 'البريد الرسمي'}</span>
                </label>
                <input
                  id="set-email"
                  type="email"
                  dir="ltr"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="set-web"
                  className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-[#0f2e20]"
                >
                  <Globe className="h-3.5 w-3.5 text-[#198754]" />
                  <span>{isEn ? 'Website' : 'الموقع الإلكتروني'}</span>
                </label>
                <input
                  id="set-web"
                  type="url"
                  dir="ltr"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Warranty & Notification Defaults */}
        <section className="dhamani-card flex flex-col justify-between border border-[#dcebe2] bg-white p-5 sm:p-6">
          <div className="space-y-3.5">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="icon-3d grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ee]">
                <SettingsGearIcon className="h-11 w-11" />
              </span>
              <div>
                <h2 className="text-[16px] font-extrabold text-[#0f5132]">
                  {isEn ? 'Warranty & Alert Defaults' : 'إعدادات الضمان والتنبيهات'}
                </h2>
                <p className="text-[12px] text-[#5d786a]">
                  {isEn
                    ? 'Customize defaults when issuing new warranties'
                    : 'تخصيص القيم الافتراضية عند إصدار ضمان جديد'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="set-months" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                  {isEn ? 'Default Duration' : 'المدة الافتراضية'}
                </label>
                <select
                  id="set-months"
                  value={defaultWarrantyMonths}
                  onChange={(e) => setDefaultWarrantyMonths(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-2.5 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
                >
                  {[12, 24, 36, 60].map((m) => (
                    <option key={m} value={String(m)}>
                      {formatDuration(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="set-return" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                  {isEn ? 'Return Window (days)' : 'مهلة الاستبدال (أيام)'}
                </label>
                <input
                  id="set-return"
                  type="number" lang="en"
                  min="0"
                  max="90"
                  value={autoReturnWindowDays}
                  onChange={(e) => setAutoReturnWindowDays(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="set-warn" className="mb-1.5 block text-[12px] font-bold text-[#3f5c4d]">
                  {isEn ? 'Expiry Alert (days)' : 'تنبيه قبل الانتهاء (أيام)'}
                </label>
                <input
                  id="set-warn"
                  type="number" lang="en"
                  min="1"
                  max="120"
                  value={autoNotifyExpiringDays}
                  onChange={(e) => setAutoNotifyExpiringDays(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3 font-mono text-[13.5px] outline-none focus:border-[#198754] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-prefix" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Auto Invoice Number Prefix' : 'بادئة ترقيم الفواتير التلقائي'}
              </label>
              <input
                id="set-prefix"
                type="text"
                dir="ltr"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                placeholder="INV-2026-"
                className="min-h-[44px] w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 text-start font-mono text-[14px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="set-footer" className="mb-1.5 block text-[13px] font-bold text-[#0f2e20]">
                {isEn ? 'Warranty Certificate Footer Note' : 'نص تذييل شهادة الضمان'}
              </label>
              <textarea
                id="set-footer"
                rows={3}
                value={receiptFooterNote}
                onChange={(e) => setReceiptFooterNote(e.target.value)}
                className="w-full rounded-xl border border-[#c2dccd] bg-[#f7fbf8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#198754] focus:bg-white"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#dcebe2] bg-[#f7fbf8] p-3.5">
              <div className="flex items-center gap-2.5">
                <Bell className="h-4.5 w-4.5 text-[#198754]" />
                <div>
                  <p className="text-[13px] font-bold text-[#0f2e20]">
                    {isEn ? 'Auto-notify customer on issue' : 'إشعار العميل تلقائياً عند الإصدار'}
                  </p>
                  <p className="text-[11.5px] text-[#5d786a]">
                    {isEn
                      ? 'Shows an instant notification inside Damani Smart upon saving'
                      : 'يظهر تنبيه فوري داخل تطبيق ضماني الذكي فور حفظ الضمان'}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoNotifyOnIssue}
                onChange={(e) => setAutoNotifyOnIssue(e.target.checked)}
                className="h-4.5 w-4.5 accent-[#198754]"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e8f2ec] pt-4">
            <button
              type="button"
              onClick={handleExportAllJSON}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#dcebe2] bg-white px-4 text-[13px] font-bold text-[#0f5132] hover:bg-[#e8f5ee]"
            >
              <Download className="h-4 w-4 text-[#198754]" />
              <span>{isEn ? 'Export JSON Backup' : 'نسخة احتياطية JSON'}</span>
            </button>
          </div>
        </section>
      </div>

      {onOpenPrivacy && (
        <button type="button" onClick={onOpenPrivacy} className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center rounded-2xl border border-[#dcebe2] bg-white px-4 text-[13px] font-extrabold text-[#0f5132] hover:bg-[#e8f5ee]">
          {isEn ? 'Privacy policy & delete account' : 'سياسة الخصوصية وحذف الحساب'}
        </button>
      )}

      {/* Sticky save bar: always visible above the merchant bottom nav
          (64/72px + safe-area) on folded and open widths alike. */}
      <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 min-[431px]:bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-4">
        <button
          type="submit"
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0f5132] px-7 text-[15px] font-extrabold text-white shadow-[0_10px_24px_rgba(15,81,50,0.35)] ring-1 ring-white/40 hover:bg-[#0b3d26]"
        >
          {saved && <CheckCircle2 className="h-5 w-5" />}
          <span>
            {saved
              ? isEn
                ? 'Saved'
                : 'تم الحفظ'
              : isEn
                ? 'Save store details'
                : 'حفظ بيانات المتجر'}
          </span>
        </button>
      </div>
    </form>
  );
}
