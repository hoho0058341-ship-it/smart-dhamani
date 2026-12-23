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
  | 'rights'
  | 'settings';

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
  id: string; // e.g. warn:<id>, exp:<id>, ret:<id>, claim:<id>
  kind: 'warning' | 'expired' | 'return_window' | 'claim';
  title: string;
  subtitle: string;
  warrantyId?: string;
  claimId?: string;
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
