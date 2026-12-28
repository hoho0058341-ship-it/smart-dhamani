import type { UserProfile } from '../types/warranty';

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  email: '',
  phone: '',
  city: 'الرياض',
  warningThresholdDays: 30,
  notificationsEnabled: true,
  avatarUrl: '',
};

export const DEFAULT_MERCHANT_SETTINGS = {
  defaultWarrantyMonths: 24,
  autoReturnWindowDays: 7,
  autoNotifyOnIssue: true,
  autoNotifyExpiringDays: 30,
  vatNumber: '',
  invoicePrefix: 'INV-',
  receiptFooterNote:
    'يشمل الضمان عيوب التصنيع وفق أنظمة وزارة التجارة السعودية. يرجى إبراز رقم الفاتورة أو البطاقة الرقمية عند الصيانة.',
  supportEmail: '',
  supportPhone: '',
  whatsappNumber: '',
  website: '',
  logoTagline: '',
};

