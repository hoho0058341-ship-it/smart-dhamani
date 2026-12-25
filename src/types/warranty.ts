export type WarrantyCategory =
  | 'إلكترونيات'
  | 'أجهزة منزلية'
  | 'أثاث'
  | 'سيارات ومركبات'
  | 'أخرى';

export type WarrantyStatusKey = 'active' | 'warning' | 'expired';

export type ClaimStatusKey = 'under_review' | 'approved' | 'rejected' | 'completed';

export type ClaimTypeKey = 'repair' | 'replacement' | 'refund';

export type NavView =
  | 'dashboard'
  | 'scan'
  | 'warranties'
  | 'add'
  | 'claims'
  | 'offers'
  | 'rights'
  | 'settings';

export type PortalRole = 'consumer' | 'merchant';

export type AccountAuthMode = 'login' | 'register';

export interface PortalSession {
  role: PortalRole;
  accountId?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  city?: string;
  merchantName?: string;
  merchantCR?: string;
  branch?: string;
  isGuest?: boolean;
  rememberMe?: boolean;
  loggedInAt?: string;
}

export interface StoredPortalAccount {
  id: string;
  role: PortalRole;
  fullName?: string;
  merchantName?: string;
  merchantCR?: string;
  branch?: string;
  city?: string;
  phone: string;
  email?: string;
  passwordHash: string;
  createdAt: string;
}

export type OfferTypeKey = 'discount' | 'extended_warranty' | 'maintenance' | 'bundle';

export type OfferAudienceKey = 'all' | 'expiring_soon' | 'specific_phone';

export interface MerchantOffer {
  id: string;
  merchantName: string;
  merchantCR: string;
  title: string;
  description: string;
  offerType: OfferTypeKey;
  discountValue: string;
  promoCode: string;
  targetAudience: OfferAudienceKey;
  targetPhone?: string;
  category?: WarrantyCategory;
  validUntil: string; // YYYY-MM-DD
  status: 'active' | 'paused';
  createdAt: string;
}

export interface MerchantBranch {
  id: string;
  merchantName: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  workingHours: string;
  isMain?: boolean;
}

export interface MerchantSettings {
  defaultWarrantyMonths: number;
  autoReturnWindowDays: number;
  autoNotifyOnIssue: boolean;
  autoNotifyExpiringDays: number;
  vatNumber: string;
  invoicePrefix: string;
  receiptFooterNote: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  website: string;
  logoTagline: string;
}

export type WarrantySortKey =
  | 'expiry_asc'
  | 'purchase_desc'
  | 'price_desc'
  | 'name_asc';

export type ViewMode = 'grid' | 'table';

export interface ReceiptMeta {
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ReceiptAttachment extends ReceiptMeta {
  dataUrl: string;
}

export interface Warranty {
  id: string;
  product: string;
  brand: string;
  store: string;
  branch?: string;
  invoice: string;
  serialNumber?: string;
  storePhone?: string;
  purchase: string; // YYYY-MM-DD
  months: number;
  price: string; // decimal string in SAR
  category: WarrantyCategory;
  notes: string;
  imageUrl?: string;
  /** Lightweight metadata stored in localStorage; file blob lives in IndexedDB */
  receiptMeta?: ReceiptMeta;
  /** Optional inline receipt only used transiently or in JSON backup payloads */
  receipt?: ReceiptAttachment;
  /** Optional 7-day exchange/return reminder toggle */
  returnReminderEnabled?: boolean;
  /** True when extracted via ZATCA/scanner verified flow */
  verifiedStore?: boolean;
  /** Optional consumer mobile number linked by merchant portal */
  consumerPhone?: string;
  /** Optional merchant Commercial Registration number */
  merchantCR?: string;
  /** True when issued digitally from the business portal */
  issuedByMerchant?: boolean;
  createdAt: string;
}

export interface WarrantyStatusInfo {
  key: WarrantyStatusKey;
  label: string;
  remainDays: number;
  elapsedDays: number;
  totalDays: number;
  endDate: Date;
  endDateIso: string;
  progress: number; // 0..100 elapsed percentage
}

export interface ReturnWindowInfo {
  active: boolean;
  remainDays: number;
  endDate: Date;
  endDateIso: string;
}

export interface Claim {
  id: string;
  refNumber: string;
  warrantyId: string;
  warrantyProduct: string;
  warrantyBrand: string;
  store: string;
  invoice: string;
  serialNumber?: string;
  type: ClaimTypeKey;
  status: ClaimStatusKey;
  issueDescription: string;
  contactPhone: string;
  createdAt: string; // YYYY-MM-DD
  updatedAt: string;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  city: string;
  warningThresholdDays: number;
  notificationsEnabled: boolean;
  avatarUrl?: string;
}

export interface NotificationState {
  read?: boolean;
  snoozedUntil?: string; // YYYY-MM-DD
}

export interface NotificationItem {
  id: string; // e.g. warn:<id>, exp:<id>, ret:<id>, claim:<id>, offer:<id>
  kind: 'warning' | 'expired' | 'return_window' | 'claim' | 'offer';
  title: string;
  subtitle: string;
  warrantyId?: string;
  claimId?: string;
  offerId?: string;
  isRead: boolean;
  isSnoozed: boolean;
}

export interface WarrantyFormValues {
  product: string;
  brand: string;
  store: string;
  branch: string;
  invoice: string;
  serialNumber: string;
  storePhone: string;
  purchase: string;
  months: string;
  price: string;
  category: WarrantyCategory;
  notes: string;
  returnReminderEnabled: boolean;
  verifiedStore?: boolean;
  receipt?: ReceiptAttachment;
  receiptMeta?: ReceiptMeta;
  imageUrl?: string;
}

export type WarrantyFormErrors = Partial<Record<keyof WarrantyFormValues, string>>;

export interface DashboardStats {
  total: number;
  active: number;
  warning: number;
  expired: number;
  totalProtectedValue: number;
  totalPortfolioValue: number;
  categoryBreakdown: Array<{
    category: WarrantyCategory;
    count: number;
    value: number;
    percentage: number;
  }>;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  profile: UserProfile;
  warranties: Warranty[];
  claims: Claim[];
}
