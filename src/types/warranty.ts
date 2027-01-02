export type WarrantyCategory =
  | 'إلكترونيات'
  | 'أجهزة منزلية'
  | 'أثاث'
  | 'سيارات ومركبات'
  | 'أخرى';

export type WarrantyStatusKey = 'active' | 'warning' | 'expired';
/** Filter tabs in «ضماناتي»: date status plus transferred-out. */
export type WarrantyFilterKey = WarrantyStatusKey | 'transferred';

export type ClaimStatusKey = 'under_review' | 'approved' | 'rejected' | 'completed';

export type ClaimTypeKey = 'repair' | 'replacement' | 'refund';

/** Merchant-side claim progress on the shared merchantClaims document. */
export type MerchantClaimStatusKey =
  // Phase-3 merchant workflow (canonical).
  | 'new'
  | 'inspecting'
  | 'fixed_or_replaced'
  | 'closed'
  // Legacy values already stored on merchantClaims documents.
  | 'under_review'
  | 'approved'
  | 'repairing'
  | 'rejected';

export type NavView =
  | 'dashboard'
  | 'scan'
  | 'warranties'
  | 'add'
  | 'claims'
  | 'offers'
  | 'rights'
  | 'promo'
  | 'settings';

export type PortalRole = 'consumer' | 'merchant';

export type AccountAuthMode = 'login' | 'register';

export interface PortalSession {
  role: PortalRole;
  accountId?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  /** True when the phone is claimed by another account (one number = one account). */
  phoneConflict?: boolean;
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
  /** Legacy only; never persisted (stripped in storage utils). */
  passwordHash?: string;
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
  /** Normalized +9665… copy stored on the shared cloud document. */
  targetPhoneNormalized?: string;
  /** Publishing merchant account; absent on device-only legacy offers. */
  merchantUid?: string;
  category?: WarrantyCategory;
  validUntil: string; // YYYY-MM-DD
  status: 'active' | 'paused';
  createdAt: string;
  /** Customers who redeemed this offer (cloud counter, merchant stats). */
  redemptionCount?: number;
}

/** One customer's one-time use of an offer (offer_redemptions/{id}). */
export interface OfferRedemption {
  id: string;
  offerId: string;
  merchantUid: string;
  consumerId: string;
  couponCode: string;
  discountValue: string;
  offerTitle: string;
  /** ISO instant the merchant confirmed the discount. */
  redeemedAt: string;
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
  /** Merchant onboarding: city / short address shown on issued warranties. */
  city?: string;
  address?: string;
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

export type InvoiceLifecycleStatus = 'valid' | 'replaced' | 'refunded';

export type InvoiceVerificationStatus = 'verified' | 'warning';

export type ServiceRecordStatus = 'in_repair' | 'repaired' | 'replaced';

export interface ServiceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  faultDescription: string;
  faultTag?: string;
  status: ServiceRecordStatus;
  notes?: string;
  /** 'merchant' records come from the shared maintenanceRecords archive
      and are read-only for the consumer. Absent = consumer's own entry. */
  source?: 'consumer' | 'merchant';
  merchantName?: string;
  claimId?: string;
  createdAt: string;
}

export interface TransferHistoryEntry {
  id: string;
  fromOwner: string;
  toOwner: string;
  toPhone?: string;
  transferCode: string;
  transferredAt: string; // ISO string
  originalInvoiceFingerprint: string;
}

export interface PendingTransferRecord {
  code: string;
  /** Sender consent (peer transfer text ج), kept apart from recipient's. */
  senderDeclarationAccepted?: boolean;
  senderDeclarationType?: 'peer_to_peer';
  senderDeclarationVersion?: string;
  senderHasSerialNumber?: boolean;
  senderDeclarationText?: string;
  senderAcceptedAt?: string;
  senderAcceptedByUid?: string;
  platformDisclaimerAccepted?: boolean;
  warrantyId: string;
  warrantySnapshot: Warranty;
  fromOwner: string;
  originalInvoiceFingerprint: string;
  createdAt: string;
  expiresAt: string;
  claimed?: boolean;
  claimedBy?: string;
  claimedByUid?: string;
  claimedAt?: string;
}

export interface SecurityAlertEvent {
  id: string;
  kind: 'duplicate_invoice' | 'duplicate_serial' | 'suspicious_invoice' | 'repeated_fault';
  store?: string;
  invoice?: string;
  vatNumber?: string;
  serialNumber?: string;
  message: string;
  createdAt: string;
}

export interface WarrantyAuditEntry {
  id: string;
  action: string;
  at: string; // ISO timestamp
  details?: string;
}

export interface Warranty {
  id: string;
  product: string;
  brand: string;
  store: string;
  branch?: string;
  invoice: string;
  serialNumber?: string;
  /** Part / item number printed on the paper invoice (optional). */
  partNumber?: string;
  quantity?: number;
  taxAmount?: string;
  storePhone?: string;
  warrantyTerms?: string;
  purchase: string; // YYYY-MM-DD
  months: number;
  /** Short warranty in days (7/30) chosen in scan preview; takes precedence over months for expiry. */
  warrantyDays?: number;
  price: string; // decimal string in SAR
  category: WarrantyCategory;
  notes: string;
  imageUrl?: string;
  /** Library product photo chosen/confirmed at issuance (v121): the
      library entry id and its URL snapshot. Part of the warranty record,
      so it travels with acceptance, transfer and claims. */
  productImageId?: string;
  productImageUrl?: string;
  /** v127: what the warranty covers — a resalable product/device or a
      service (تغيير زيت / صيانة). Chosen by the merchant at issuance and
      saved on the warranty record, so it travels with acceptance and
      transfer. Absent means 'product': every pre-v127 warranty (and any
      consumer-added one) behaves exactly as before. Service warranties
      hide the owner-order («المالك الأول/الثاني») displays — ownership
      order is meaningless for a service. */
  warrantyKind?: 'product' | 'service';
  /** Lightweight metadata stored in localStorage; file blob lives in IndexedDB */
  receiptMeta?: ReceiptMeta;
  /** Optional inline receipt only used transiently or in JSON backup payloads */
  receipt?: ReceiptAttachment;
  /** Optional 7-day exchange/return reminder toggle */
  returnReminderEnabled?: boolean;
  /** True when extracted via ZATCA/scanner verified flow */
  verifiedStore?: boolean;
  /** ZATCA QR invoice: core invoice data locked against tampering. */
  zatcaLocked?: boolean;
  /** Optional consumer mobile number linked by merchant portal */
  consumerPhone?: string;
  /** Optional merchant Commercial Registration number */
  merchantCR?: string;
  /** Issuing merchant account uid; routes consumer claims to that merchant. */
  merchantId?: string;
  /** Issuing staff identity copied from the merchant record, when set. */
  issuedByName?: string;
  issuedByStaffId?: string;
  issuedByRole?: string;
  /** Acceptance state on the merchant original / consumer copy. */
  status?: string;
  acceptedBy?: string;
  acceptedAt?: string;
  /** One-time claim token (the DHM code) and how it was redeemed. */
  claimToken?: string;
  tokenUsed?: boolean;
  claimChannel?: 'link' | 'qr' | 'manual' | 'banner' | 'in_app';
  merchantCity?: string;
  merchantAddress?: string;
  /** True when issued digitally from the business portal */
  issuedByMerchant?: boolean;
  /** Manual warranty the store later confirmed (badge: موثق من المنشأة). */
  storeConfirmed?: boolean;
  confirmedByMerchantName?: string;
  confirmedByMerchantUid?: string;
  confirmedAt?: string;
  confirmationRequestCode?: string;
  confirmationStatus?: 'pending' | 'accepted' | 'rejected' | 'blocked';
  confirmationRejectionReason?: string;
  confirmationRequestedAt?: string;
  /** Delivery status for merchant-to-consumer direct warranty linking */
  deliveryStatus?: 'delivered' | 'pending_claim' | 'claimed_via_qr';
  /** Temporary backup claim code shown to merchant for crowded cashier QR pickup */
  claimCode?: string;
  /** Expiration ISO timestamp for the backup claim QR */
  claimExpiresAt?: string;
  /** Optional consumer account ID matched from scanned Consumer QR */
  issuedToAccountId?: string;
  /** ISO timestamp when pending warranty was delivered or claimed */
  claimedAt?: string;
  /** Consumer acceptance state for merchant-issued warranties */
  consumerAcceptanceStatus?: 'pending_acceptance' | 'accepted' | 'rejected';
  /** Recorded reason when a consumer rejects a mismatched warranty */
  consumerRejectionReason?: string;
  /** ISO timestamp when consumer accepted or rejected the incoming warranty */
  consumerDecisionAt?: string;
  /** Optional 15-digit VAT number from ZATCA QR or manual entry */
  vatNumber?: string;
  /** Optional invoice timestamp (ISO/time string) */
  invoiceTime?: string;
  /** Optional VAT amount string */
  vatAmount?: string;
  /** True when ZATCA Phase 2 digital signature/hash TLV tags (6-9) are present */
  zatcaSignaturePresent?: boolean;
  /** Invoice verification classification */
  verificationStatus?: InvoiceVerificationStatus;
  /** Specific verification issues if flagged as warning */
  verificationIssues?: string[];
  /** Unique fingerprint key (VAT|Invoice|Date) for duplicate invoice detection */
  invoiceFingerprint?: string;
  /** Invoice lifecycle status controlled by merchant portal */
  invoiceStatus?: InvoiceLifecycleStatus;
  /** Certified maintenance & repair log */
  serviceHistory?: ServiceRecord[];
  /** Active transfer code if pending ownership transfer */
  pendingTransferCode?: string;
  /** Expiry ISO timestamp for pending transfer code */
  pendingTransferExpiresAt?: string;
  /** True on the recipient's copy: received via transfer, still owned. */
  transferred?: boolean;
  /** True on the seller's copy once the buyer claimed it: no longer owned. */
  transferredOut?: boolean;
  transferredOutAt?: string; // ISO timestamp of the claim
  transferredToName?: string;
  transferredToPhone?: string;
  transferReference?: string; // DHM-TR code of the completed transfer
  /** Full ownership transfer trail preserving original invoice integrity */
  transferHistory?: TransferHistoryEntry[];
  /** Consumer's own personal note; never alters merchant terms/notes. */
  consumerNote?: string;
  /** Soft delete: hidden from consumer UI only; original record kept. */
  hiddenFromConsumerAt?: string;
  /** Append-only audit trail (notes/service edits on locked warranties) */
  auditLog?: WarrantyAuditEntry[];
  /** Canonical schema fields mirrored by the safe adapter. */
  invoiceNumber?: string;
  productName?: string;
  purchaseDate?: string;
  expiryDate?: string;
  transferId?: string;
  schemaVersion?: number;
  /** Future/unknown fields preserved untouched by the adapter. */
  extra?: Record<string, unknown>;
  /* Legal declarations (shared contract with the merchant app). */
  productCondition?: 'new' | 'used_under_warranty';
  conditionNotes?: string;
  merchantDeclarationAccepted?: boolean;
  merchantDeclarationVersion?: string;
  merchantHasSerialNumber?: boolean;
  merchantDeclarationText?: string;
  /** ISO string in transferred payloads; Timestamp in merchant cloud doc. */
  merchantAcceptedAt?: string;
  merchantAcceptedByUid?: string;
  declarationAccepted?: boolean;
  declarationType?: 'merchant_to_customer' | 'peer_to_peer';
  declarationVersion?: string;
  hasSerialNumber?: boolean;
  declarationText?: string;
  acceptedByUid?: string;
  acceptedByPhone?: string;
  senderDeclarationAccepted?: boolean;
  senderDeclarationType?: 'peer_to_peer';
  senderDeclarationVersion?: string;
  senderHasSerialNumber?: boolean;
  senderDeclarationText?: string;
  senderAcceptedAt?: string;
  senderAcceptedByUid?: string;
  platformDisclaimerAccepted?: boolean;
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
  /** Issuing merchant account uid copied from the warranty, when known. */
  merchantId?: string;
  vatNumber?: string;
  invoiceNumber?: string;
  productName?: string;
  purchaseDate?: string;
  expiryDate?: string;
  transferId?: string;
  attachmentName?: string;
  claimMediaUrl?: string;
  schemaVersion?: number;
  extra?: Record<string, unknown>;
  /** Merchant's reply from the shared merchantClaims document. */
  merchantReply?: string;
  /** Technician's reply (technicalReply) from the shared document. */
  technicalReply?: string;
  /** Merchant-side progress mirrored from the shared document. */
  merchantStatus?: MerchantClaimStatusKey;
  /** Last merchant-side update instant mirrored from the shared doc. */
  merchantUpdatedAt?: string;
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
  id: string; // e.g. warn:<id>, exp:<id>, ret:<id>, claim:<id>, offer:<id>, incoming:<id>
  kind: 'warning' | 'expired' | 'return_window' | 'claim' | 'offer' | 'incoming_warranty' | 'transfer_out' | 'transfer_in' | 'store_arrival';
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
  vatNumber: string;
  serialNumber: string;
  storePhone: string;
  purchase: string;
  months: string;
  /** Warranty duration unit: months (default) or days (يوم واحد/أيام محددة). */
  durationUnit?: 'months' | 'days';
  /** Days count when durationUnit is 'days'. */
  days?: string;
  price: string;
  category: WarrantyCategory;
  notes: string;
  /** Personal consumer note (locked warranties edit this, not merchant notes). */
  consumerNote?: string;
  /** Merchant terms/notes shown read-only in the locked form. */
  merchantTerms?: string;
  merchantNotes?: string;
  returnReminderEnabled: boolean;
  verifiedStore?: boolean;
  verificationStatus?: InvoiceVerificationStatus;
  verificationIssues?: string[];
  zatcaSignaturePresent?: boolean;
  vatAmount?: string;
  invoiceTime?: string;
  receipt?: ReceiptAttachment;
  receiptMeta?: ReceiptMeta;
  imageUrl?: string;
}

export type WarrantyFormErrors = Partial<Record<keyof WarrantyFormValues, string>>;

export interface DashboardStats {
  total: number;
  transferred: number;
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

export type MinistryViolationType =
  | 'suspicious_invoice'
  | 'duplicate_invoice'
  | 'repeated_fault'
  | 'warranty_refusal'
  | 'other';

export interface MinistryReportContext {
  store: string;
  product?: string;
  vatNumber?: string;
  invoice?: string;
  serialNumber?: string;
  purchaseDate?: string;
  violationType: MinistryViolationType;
  details?: string;
}
