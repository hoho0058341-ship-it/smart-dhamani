import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSiteBaseUrl } from './utils/siteUrl';
import { validateAcceptPhone, PHONE_MISMATCH_AR, PHONE_MISMATCH_EN } from './utils/acceptPhone';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type {
  Claim,
  ClaimStatusKey,
  ClaimTypeKey,
  InvoiceLifecycleStatus,
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  MinistryReportContext,
  NavView,
  NotificationItem,
  NotificationState,
  PendingTransferRecord,
  PortalRole,
  PortalSession,
  ReceiptAttachment,
  SecurityAlertEvent,
  ServiceRecord,
  UserProfile,
  ViewMode,
  Warranty,
  WarrantyCategory,
  WarrantyFormValues,
  WarrantySortKey,
  WarrantyStatusInfo,
  WarrantyFilterKey,
} from './types/warranty';
import {
  buildWarrantiesCSV,
  computeDashboardStats,
  filterAndSortWarranties,
  formatArabicDate,
  generateClaimRef,
  getReturnWindowStatus,
  getTodayISODate,
  getTomorrowISODate,
  getWarrantyStatus,
  isTransferredOut,
  markTransferredOut,
  maskPhone,
} from './utils/warrantyLogic';
import { computePurchaseDetails } from './utils/purchaseTotals';
import { ownerOrderOf, showsOwnerOrder } from './utils/ownerOrder';
import { resolveWarrantyProductImage } from './utils/productImages';
import {
  clearAllStoredKeys,
  createBackupPayload,
  loadAlertedMap,
  loadClaims,
  loadDeletedIds,
  loadMerchantBranches,
  loadMerchantOffers,
  loadMerchantSettings,
  loadNotificationStates,
  loadPendingTransfers,
  loadPortalSession,
  loadProfile,
  loadSecurityAlerts,
  loadWarranties,
  parseBackupPayload,
  saveAlertedMap,
  saveClaims,
  saveDeletedIds,
  saveMerchantBranches,
  saveMerchantOffers,
  saveMerchantSettings,
  saveNotificationStates,
  savePendingTransfers,
  savePortalSession,
  saveProfile,
  saveSecurityAlerts,
  saveWarranties,
  triggerFileDownload,
} from './utils/storage';
import {
  clearAllReceiptsFromDB,
  deleteReceiptFromDB,
  getReceiptFromDB,
  saveReceiptToDB,
} from './utils/receiptDb';
import { deleteUser, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import { parseTransferCodeFromUrl, parseIssuedClaimFromUrl, parseIssuedCodeFromUrl } from './utils/transferLink';
import {
  loadUserData,
  loadUserProfile,
  notifyInvoiceAccepted,
  registerPushNotifications,
  claimSharedTransfer,
  cancelTransferCode,
  checkIssuedLinkStatuses,
  fetchSharedTransfer,
  inspectSharedTransfer,
  loadTransfers,
  publishTransferCode,
  saveUserProfile,
  syncTransfers,
  syncUserData,
  deleteMyCloudData,
  publishPublicVerification,
  publishOffer,
  deleteOfferCloud,
  fetchMerchantOffers,
  fetchOffersForConsumer,
  subscribeOffersForConsumer,
  subscribeWarrantyInbox,
  type WarrantyInboxItem,
  fetchMyOfferRedemptions,
  publishMerchantClaim,
  subscribeMerchantClaimsForConsumer,
  subscribeMaintenanceRecordsForConsumer,
  subscribeUserDataLive,
  fetchSchemaVersion,
  SCHEMA_VERSION,
  deleteMerchantClaim,
  type SharedMaintenanceEntry,
} from './services/cloudSync';
import { isOfferVisibleTo, mergeOffers } from './utils/offers';
import { mergeWithTombstones, restoreMissingFromTransfers } from './utils/cloudMerge';
import { buildTransferredWarranty, buildAcceptedIssuedWarranty, isIssuedSnapshot, normalizeManualClaimCode, type ClaimChannel, type SharedTransferRecord } from './utils/transferClaim';
import { formatTransferDateTime } from './utils/transferTime';
import { buildCustomerDeclarationFields, buildSenderDeclarationFields } from './utils/declaration';
import { sameInvoiceSiblings } from './utils/transferSelection';
import {
  classifyPendingInbox,
  countPendingAcceptance,
  isCountableInboxStatus,
  type InboxCheck,
} from './utils/pendingAcceptance';
import { initialSyncState, syncErrorMessage, syncIndicatorLabel, type SyncState } from './utils/syncStatus';
import {
  computeNewStoreArrivals,
  expiryMilestone,
  loadSeenStoreArrivals,
  saveSeenStoreArrivals,
  type SeenStoreArrivals,
} from './utils/deviceExtras';
import { SyncNowCard } from './components/SyncNowCard';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { PublicVerifyView } from './components/PublicVerifyView';
import { OfflineBanner } from './components/OfflineBanner';
import { withMerchantMaintenance } from './utils/maintenanceRecord';
import { createManualConfirmRequest, merchantConfirmUrl, subscribeMyConfirmRequests } from './services/manualConfirm';
import { applyConfirmDecision, verificationLevel, VERIFICATION_LABELS } from './utils/verificationLevel';
import { appendAudit, applyLockedEdit, hideWarrantyFromConsumer, isArchiveOnly, isHiddenFromConsumer, isWarrantyLocked } from './utils/warrantyLock';
import {
  computeInvoiceFingerprint,
  decodeTransferQRPayload,
  findDuplicateInvoice,
  findDuplicateSerial,
  generateMinistryComplaintText,
  type ExtractedWarrantyDraft,
} from './utils/zatcaDecoder';
import { useLanguage } from './i18n';
import { isSameInvoiceDuplicate, isUnspecifiedValue } from './utils/quickChips';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { DashboardView } from './components/DashboardView';











import { ConfirmModal } from './components/ConfirmModal';
import { DevicePageBoundary } from './components/DevicePageBoundary';
import type { PrintPayload } from './components/PrintSheet';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';







import {
  acceptIncomingWarranty,
  claimIssuedWarrantyByQROrCode,
  isWarrantyPendingAcceptance,
  selectIncomingPendingWarranties,
  normalizePhoneNumber,
  rejectIncomingWarranty,
  syncPendingWarrantiesForConsumer,
} from './services/warrantyTransferService';


// Heavy screens/modals load on demand so first paint (login/dashboard) does
// not wait for the scanner, merchant portal, QR generators and print sheet.
const AuthPortalScreen = lazy(() => import('./components/AuthPortalScreen').then((m) => ({ default: m.AuthPortalScreen })));
const ScanInvoiceView = lazy(() => import('./components/ScanInvoiceView').then((m) => ({ default: m.ScanInvoiceView })));
const WarrantiesView = lazy(() => import('./components/WarrantiesView').then((m) => ({ default: m.WarrantiesView })));
const WarrantyFormView = lazy(() => import('./components/WarrantyFormView').then((m) => ({ default: m.WarrantyFormView })));
const ClaimsView = lazy(() => import('./components/ClaimsView').then((m) => ({ default: m.ClaimsView })));
const OffersView = lazy(() => import('./components/OffersView').then((m) => ({ default: m.OffersView })));
const ConsumerRightsView = lazy(() => import('./components/ConsumerRightsView').then((m) => ({ default: m.ConsumerRightsView })));
const PromoVideoView = lazy(() => import('./components/PromoVideoView').then((m) => ({ default: m.PromoVideoView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const MerchantPortalView = lazy(() => import('./components/MerchantPortalView').then((m) => ({ default: m.MerchantPortalView })));
const WarrantyDetailModal = lazy(() => import('./components/WarrantyDetailModal').then((m) => ({ default: m.WarrantyDetailModal })));
const ClaimFormModal = lazy(() => import('./components/ClaimFormModal').then((m) => ({ default: m.ClaimFormModal })));
const NotificationsModal = lazy(() => import('./components/NotificationsModal').then((m) => ({ default: m.NotificationsModal })));
const MinistryReportModal = lazy(() => import('./components/MinistryReportModal').then((m) => ({ default: m.MinistryReportModal })));
const ConsumerQRModal = lazy(() => import('./components/ConsumerQRModal').then((m) => ({ default: m.ConsumerQRModal })));
const IncomingWarrantyModal = lazy(() => import('./components/IncomingWarrantyModal').then((m) => ({ default: m.IncomingWarrantyModal })));
const PendingAcceptanceModal = lazy(() => import('./components/PendingAcceptanceModal').then((m) => ({ default: m.PendingAcceptanceModal })));
const DevicePageModal = lazy(() => import('./components/DevicePageModal').then((m) => ({ default: m.DevicePageModal })));
const PortalAuthModal = lazy(() => import('./components/PortalAuthModal').then((m) => ({ default: m.PortalAuthModal })));
const GenerateTransferModal = lazy(() => import('./components/TransferWarrantyModal').then((m) => ({ default: m.GenerateTransferModal })));
const RedeemTransferModal = lazy(() => import('./components/TransferWarrantyModal').then((m) => ({ default: m.RedeemTransferModal })));
const PrintSheet = lazy(() => import('./components/PrintSheet').then((m) => ({ default: m.PrintSheet })));

function ViewLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="جاري التحميل">
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#dcebe2] border-t-[#1b6b3e]" />
    </div>
  );
}

function emptyFormValues(): WarrantyFormValues {
  return {
    product: '',
    brand: '',
    store: '',
    branch: '',
    invoice: '',
    vatNumber: '',
    serialNumber: '',
    storePhone: '',
    purchase: getTodayISODate(),
    months: '12',
    durationUnit: 'months',
    days: '30',
    price: '',
    category: 'إلكترونيات',
    notes: '',
    returnReminderEnabled: true,
  };
}

function warrantyToFormValues(
  w: Warranty,
  receipt?: ReceiptAttachment | null
): WarrantyFormValues {
  return {
    product: w.product,
    brand: w.brand,
    store: w.store,
    branch: w.branch ?? '',
    invoice: w.invoice,
    vatNumber: w.vatNumber ?? '',
    serialNumber: w.serialNumber ?? '',
    storePhone: w.storePhone ?? '',
    purchase: w.purchase,
    months: String(w.months || 12),
    durationUnit: w.warrantyDays && w.warrantyDays > 0 ? 'days' : 'months',
    days: String(w.warrantyDays && w.warrantyDays > 0 ? w.warrantyDays : 30),
    price: w.price,
    category: w.category,
    notes: w.notes,
    consumerNote: w.consumerNote ?? '',
    merchantTerms: w.warrantyTerms ?? '',
    merchantNotes: w.notes,
    returnReminderEnabled: Boolean(w.returnReminderEnabled),
    verifiedStore: w.verifiedStore,
    receipt: receipt ?? w.receipt,
    receiptMeta: w.receiptMeta,
    imageUrl: w.imageUrl,
  };
}

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

type ConfirmAction =
  | { kind: 'delete_warranty'; id: string; label: string }
  | { kind: 'delete_claim'; id: string; label: string }
  | { kind: 'clear_all' };

export default function App() {
  const { t, lang, dir, formatDate, formatRemaining, formatWarrantyStatus } = useLanguage();
  const isEn = lang === 'en';
  const [deletedIds, setDeletedIds] = useState<string[]>(() => loadDeletedIds());
  const [warranties, setWarranties] = useState<Warranty[]>(() =>
    loadWarranties().filter((w) => !loadDeletedIds().includes(w.id))
  );
  const [claims, setClaims] = useState<Claim[]>(() =>
    loadClaims().filter((c) => !loadDeletedIds().includes(c.id))
  );
  const deletedIdsRef = useRef(deletedIds);
  deletedIdsRef.current = deletedIds;
  useEffect(() => {
    saveDeletedIds(deletedIds);
  }, [deletedIds]);
  // Tombstones are written synchronously (ref + storage + state) so a
  // refresh/sync pressed immediately after deleting can never read a
  // stale list and resurrect the record from the cloud copy.
  const addTombstones = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const next = [...new Set([...deletedIdsRef.current, ...ids])];
    deletedIdsRef.current = next;
    saveDeletedIds(next);
    setDeletedIds(next);
  }, []);
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [notificationStates, setNotificationStates] = useState<
    Record<string, NotificationState>
  >(() => loadNotificationStates());
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlertEvent[]>(() =>
    loadSecurityAlerts()
  );
  const [pendingTransfers, setPendingTransfers] = useState<PendingTransferRecord[]>(() =>
    loadPendingTransfers()
  );


  // Warm the two most-used lazy screens while the phone is idle so tapping
  // «المسح» or «ضماناتي» does not wait on a download first.
  useEffect(() => {
    const warm = () => {
      void import('./components/ScanInvoiceView');
      void import('./components/WarrantiesView');
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (ric) {
      const id = ric(warm);
      return () => (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const [portalSession, setPortalSession] = useState<PortalSession | null>(() =>
    loadPortalSession()
  );
  // Latest session for same-tick saves: the settings form calls
  // onUpdateSession then onUpdateSettings, and the Firestore profile
  // write must carry the NEW store name/CR, not the stale closure.
  const portalSessionRef = useRef<PortalSession | null>(null);
  const [offers, setOffers] = useState<MerchantOffer[]>(() => loadMerchantOffers());
  // Offers published by other stores, fetched from the shared cloud
  // collection for the consumer view. Never persisted as own offers.
  const [remoteOffers, setRemoteOffers] = useState<MerchantOffer[]>([]);
  const [offerRedemptions, setOfferRedemptions] = useState<
    Record<string, import('./types/warranty').OfferRedemption>
  >({});
  const consumerOffers = useMemo(() => mergeOffers(offers, remoteOffers), [offers, remoteOffers]);
  const offersRef = useRef<MerchantOffer[]>([]);
  offersRef.current = offers;
  const [branches, setBranches] = useState<MerchantBranch[]>(() => loadMerchantBranches());
  const [merchantSettings, setMerchantSettings] = useState<MerchantSettings>(() =>
    loadMerchantSettings()
  );
  // Real business only: purge any legacy demo-merchant sample data.
  useEffect(() => { try { localStorage.removeItem('smart-dhamani-demo-merchant-v1'); } catch { /* ignore */ } }, []);
  // Force-refresh once when a new service worker takes control, so a
  // published redesign is never hidden behind the previous cache.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded || !hadController) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    void navigator.serviceWorker.getRegistration?.().then((reg) => reg?.update?.()).catch(() => undefined);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);
  const [portalAuthOpen, setPortalAuthOpen] = useState(false);
  const [portalAuthInitialRole, setPortalAuthInitialRole] = useState<PortalRole>('merchant');
  const [showFullAuth, setShowFullAuth] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Warranties view filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WarrantyFilterKey | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<WarrantyCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<WarrantySortKey>('expiry_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Form edit state
  const [editingWarrantyId, setEditingWarrantyId] = useState<string | null>(null);
  const [formInitialValues, setFormInitialValues] = useState<WarrantyFormValues>(() =>
    emptyFormValues()
  );

  // Modals
  const [selectedWarrantyId, setSelectedWarrantyId] = useState<string | null>(null);
  const [claimModalState, setClaimModalState] = useState<{
    open: boolean;
    warrantyId?: string;
  }>({ open: false });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [devicePageId, setDevicePageId] = useState<string | null>(null);
  const [seenStoreArrivals, setSeenStoreArrivals] = useState<SeenStoreArrivals>(() =>
    loadSeenStoreArrivals()
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [ministryReportContext, setMinistryReportContext] = useState<MinistryReportContext | null>(
    null
  );
  const [transferModalWarrantyId, setTransferModalWarrantyId] = useState<string | null>(null);
  const [transferModalRecord, setTransferModalRecord] = useState<PendingTransferRecord | null>(
    null
  );
  const [transferPublishing, setTransferPublishing] = useState(false);
  // Same-invoice product choice: siblings + the one chosen product.
  const [transferSiblings, setTransferSiblings] = useState<Warranty[]>([]);
  const [transferSelectedId, setTransferSelectedId] = useState<string | null>(null);
  const [redeemTransferOpen, setRedeemTransferOpen] = useState(false);
  const [redeemInitialCode, setRedeemInitialCode] = useState('');
  // Accept link (?t=DHM-TR-...): open redeem prefilled after sign-in.
  const [pendingAcceptCode, setPendingAcceptCode] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseTransferCodeFromUrl(window.location.search) : null
  );
  // Merchant-issued accept link (?c=DHM-CLAIM:...): claim after sign-in,
  // same style as the individual transfer accept link.
  const [pendingIssuedClaim, setPendingIssuedClaim] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseIssuedClaimFromUrl(window.location.search) : null
  );
  // Store-issued temporary link (?i=DHM-ISS-...): after individual
  // sign-in, show the invoice with accept/reject (24h, one use).
  const [pendingIssuedCode, setPendingIssuedCode] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseIssuedCodeFromUrl(window.location.search) : null
  );
  const [issuedLink, setIssuedLink] = useState<{ code: string; record: SharedTransferRecord; warranty: Warranty; channel: ClaimChannel } | null>(null);
  // Peer-transfer preview: details first, acceptance only from preview.
  const [transferPreview, setTransferPreview] = useState<{ code: string; record: SharedTransferRecord; warranty: Warranty; channel: ClaimChannel; ownerLabel: string; local?: boolean } | null>(null);
  const redeemPreviewRef = useRef<((code: string, channel: ClaimChannel) => void) | null>(null);
  const [expiredLinkPage, setExpiredLinkPage] = useState(false);
  useEffect(() => {
    if (!pendingAcceptCode) return;
    if (!portalSession?.accountId) {
      setPortalAuthInitialRole('consumer');
      setShowFullAuth(true);
      return;
    }
    const code = pendingAcceptCode;
    setPendingAcceptCode(null);
    // Link opens the details preview directly (acceptance burns the code).
    redeemPreviewRef.current?.(code, 'link');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('t');
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.toString());
    } catch { /* link cleanup is best-effort */ }
  }, [pendingAcceptCode, portalSession?.accountId]);
  const [consumerQROpen, setConsumerQROpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [publicVerifyToken] = useState<string | null>(() => {
    try {
      const v = new URLSearchParams(window.location.search).get('verify') || '';
      return /^[a-f0-9]{24,64}$/i.test(v) ? v : null;
    } catch { return null; }
  });
  const [warrantyInboxItems, setWarrantyInboxItems] = useState<WarrantyInboxItem[]>([]);
  const [incomingModalState, setIncomingModalState] = useState<{
    open: boolean;
    initialId: string | null;
  }>({ open: false, initialId: null });
  // v113: «بانتظار القبول» list + per-code inbox classification, so a
  // used/expired/self code never blocks or inflates the pending count.
  const [pendingListOpen, setPendingListOpen] = useState(false);
  const [inboxChecks, setInboxChecks] = useState<Record<string, InboxCheck>>({});
  const inboxCheckInFlightRef = useRef<Set<string>>(new Set());
  const [dismissedInboxKeys, setDismissedInboxKeys] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('dhamani-dismissed-inbox-v1') || '[]');
      return Array.isArray(raw) ? raw.filter((k) => typeof k === 'string') : [];
    } catch {
      return [];
    }
  });
  const [lastMerchantSession, setLastMerchantSession] = useState<PortalSession | null>(null);
  // Merchant maintenance archive (maintenanceRecords + entries embedded
  // on merchantClaims): read-only live mirror for display, never uploaded.
  const [merchantMaintenance, setMerchantMaintenance] = useState<SharedMaintenanceEntry[]>([]);
  const [showRejectedWarranties, setShowRejectedWarranties] = useState(false);

  // Print sheet
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const autoAlertRanRef = useRef(false);
  const handleOpenPortalRef = useRef<(role: PortalRole) => void>(() => undefined);

  // Visible manual sync («مزامنة الآن») + honest last-sync status.
  const [syncState, setSyncState] = useState<SyncState>(() => {
    try {
      const last = localStorage.getItem('dhamani-last-sync-at');
      return { ...initialSyncState, lastSyncAt: last || null };
    } catch {
      return initialSyncState;
    }
  });
  const syncLockRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const syncedSnapshotRef = useRef<Record<string, string>>((() => {
    try {
      return JSON.parse(localStorage.getItem('dhamani-synced-snapshot') || '{}') as Record<string, string>;
    } catch {
      return {};
    }
  })());
  const recordHash = (r: { id: string }) => JSON.stringify(r);
  const localOnlyCount = useMemo(() => {
    const snap = syncedSnapshotRef.current;
    return [...warranties, ...claims].filter((r) => snap[r.id] !== recordHash(r)).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warranties, claims, syncState.lastSyncAt]);
  const markSynced = useCallback((
    ws: Warranty[],
    cs: Claim[],
    totalInAccount: number,
    failedIds: string[] = []
  ) => {
    // Keep prior snapshot entries: an empty/stale sync must not erase
    // the proof of records it did not touch, and refused records stay
    // counted as device-only.
    const snap: Record<string, string> = { ...syncedSnapshotRef.current };
    for (const r of [...ws, ...cs]) {
      if (!failedIds.includes(r.id)) snap[r.id] = recordHash(r);
    }
    syncedSnapshotRef.current = snap;
    const now = new Date().toISOString();
    try {
      localStorage.setItem('dhamani-last-sync-at', now);
      localStorage.setItem('dhamani-synced-snapshot', JSON.stringify(snap));
    } catch { /* status still shows for this session */ }
    setSyncState({ phase: 'success', lastSyncAt: now, syncedCount: totalInAccount, error: null });
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist lightweight state to localStorage
  useEffect(() => {
    const ok = saveWarranties(warranties);
    if (!ok) {
      showToast(
        isEn
          ? 'Could not save data to browser storage (storage may be full).'
          : 'تعذر حفظ البيانات في مساحة المتصفح (قد تكون المساحة ممتلئة).',
        'error'
      );
    }
  }, [warranties, showToast, isEn]);

  useEffect(() => {
    saveClaims(claims);
  }, [claims]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveNotificationStates(notificationStates);
  }, [notificationStates]);

  useEffect(() => {
    savePortalSession(portalSession);
  }, [portalSession]);

  // Real account: Firebase Auth session is the source of truth.
  const cloudLoadedForRef = useRef<string | null>(null);
  const cloudPermissionWarnedRef = useRef(false);
  const warrantiesRef = useRef(warranties);
  warrantiesRef.current = warranties;
  const claimsRef = useRef(claims);
  claimsRef.current = claims;
  const pendingTransfersRef = useRef(pendingTransfers);
  pendingTransfersRef.current = pendingTransfers;

  /**
   * «مزامنة الآن»: pull the account copy, merge (upload-only protections
   * stay), push the merged result, and report the real outcome.
   */
  const handleSyncNow = useCallback(async (): Promise<void> => {
    if (syncLockRef.current) { syncQueuedRef.current = true; return; }
    syncLockRef.current = true;
    try {
    const user = auth.currentUser;
    if (!user) {
      const message = syncErrorMessage(
        Object.assign(new Error('no-session'), { code: 'auth/no-session' }),
        isEn
      );
      setSyncState((prev) => ({ ...prev, phase: 'error', error: message }));
      showToast(message, 'error');
      handleOpenPortalRef.current('consumer');
      return;
    }
    setSyncState((prev) => ({ ...prev, phase: 'syncing', error: null }));
    try {
      const cloud = await loadUserData(user.uid);
      const allDeleted = [...new Set([...deletedIdsRef.current, ...cloud.deletedIds])];
      setDeletedIds(allDeleted);
      let cloudTransfers: PendingTransferRecord[] = [];
      try {
        cloudTransfers = await loadTransfers(user.uid);
      } catch {
        /* sender recovery retried on next sync */
      }
      const mergedWarranties = restoreMissingFromTransfers(
        mergeWithTombstones(warrantiesRef.current, cloud.warranties, allDeleted),
        cloudTransfers,
        allDeleted
      );
      const mergedClaims = mergeWithTombstones(claimsRef.current, cloud.claims, allDeleted);
      setWarranties(mergedWarranties);
      setClaims(mergedClaims);
      cloudLoadedForRef.current = user.uid;
      // Publish any unclaimed transfer codes too, and let a failure
      // surface here instead of the recipient discovering "not found".
      const mergedTransfers = [...pendingTransfersRef.current];
      for (const r of cloudTransfers) {
        const i = mergedTransfers.findIndex((x) => x.code === r.code);
        if (i === -1) mergedTransfers.push(r);
        else if (r.claimed && !mergedTransfers[i].claimed) mergedTransfers[i] = { ...mergedTransfers[i], ...r };
      }
      setPendingTransfers(mergedTransfers);
      // Buyer claimed a code: seller copy becomes archival «منقولة».
      const markedWarranties = markTransferredOut(mergedWarranties, mergedTransfers, user.uid);
      if (markedWarranties !== mergedWarranties) setWarranties(markedWarranties);
      let transferError: unknown = null;
      try {
        await syncTransfers(user.uid, mergedTransfers);
      } catch (err) {
        transferError = err;
      }
      const result = await syncUserData(user.uid, markedWarranties, mergedClaims, allDeleted);
      if (transferError && result.failed === 0) {
        // Records reached the account; only publishing a transfer code
        // was refused (shared transfers/{code} rules). That must not
        // mark the whole sync as failed or claim records are missing.
        const message = syncErrorMessage(transferError, isEn, 'transfer');
        markSynced(markedWarranties, mergedClaims, markedWarranties.length + mergedClaims.length);
        showToast(message, 'error');
        return;
      }
      const total = markedWarranties.length + mergedClaims.length;
      if (result.failed > 0) {
        const message = isEn
          ? `Synced ${result.synced} records; ${result.failed} were refused by the cloud and stay on this device.`
          : `تمت مزامنة ${result.synced} سجل، و${result.failed} رفضتها السحابة وبقيت على هذا الجهاز.${result.failedFields.length ? ` الحقول المرفوضة: ${result.failedFields.join('، ')}.` : ''}`;
        markSynced(markedWarranties, mergedClaims, result.synced, result.failedIds);
        setSyncState((prev) => ({ ...prev, phase: 'error', error: message }));
        showToast(message, 'error');
        return;
      }
      markSynced(markedWarranties, mergedClaims, total);
      showToast(
        isEn
          ? `Sync complete: ${total} records are in your account.`
          : `اكتملت المزامنة: ${total} سجل في حسابك الآن.`
      );
    } catch (error) {
      const message = syncErrorMessage(error, isEn);
      setSyncState((prev) => ({ ...prev, phase: 'error', error: message }));
      showToast(message, 'error');
    }
    } finally {
      syncLockRef.current = false;
      if (syncQueuedRef.current) {
        syncQueuedRef.current = false;
        window.setTimeout(() => { void handleSyncNowRef.current(); }, 400);
      }
    }
  }, [isEn, markSynced, showToast]);
  const handleSyncNowRef = useRef(handleSyncNow);
  handleSyncNowRef.current = handleSyncNow;
  const handleRefresh = useCallback(async () => {
    await handleSyncNow();
    try {
      const reg = await navigator.serviceWorker?.getRegistration?.();
      await reg?.update?.();
    } catch { /* cache refresh is best-effort; session untouched */ }
  }, [handleSyncNow]);
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        cloudLoadedForRef.current = null;
        if (warrantiesRef.current.length > 0 && !cloudPermissionWarnedRef.current) {
          cloudPermissionWarnedRef.current = true;
          showToast(
            isEn
              ? 'Your invoices are only on this device. Sign in so they sync to your account before deleting or updating the app.'
              : 'فواتيرك محفوظة على هذا الجهاز فقط. سجّل دخولك لمزامنتها لحسابك قبل حذف التطبيق أو تحديثه.',
            'error'
          );
        }
        setPortalSession((prev) => (prev?.accountId ? null : prev));
        return;
      }
      void (async () => {
        try {
          const profileDoc = await loadUserProfile(user.uid);
          const storedRole = (profileDoc as { role?: string } | null)?.role;
          if (storedRole === 'merchant' || storedRole === 'business') {
            // Consumer-only app: merchant accounts are gated to the
            // establishments portal; their data is never loaded or written.
            setPortalSession({
              role: 'merchant',
              accountId: user.uid,
              merchantName: profileDoc?.merchantName,
              email: profileDoc?.email || user.email || undefined,
              isGuest: false,
              rememberMe: true,
              loggedInAt: new Date().toISOString(),
            });
            return;
          }
          setPortalSession((prev) => {
            if (prev?.accountId === user.uid) return prev;
            return {
              role: profileDoc?.role === 'merchant' ? 'merchant' : 'consumer',
              accountId: user.uid,
              fullName: profileDoc?.fullName || user.displayName || undefined,
              merchantName: profileDoc?.merchantName,
              merchantCR: profileDoc?.merchantCR,
              branch: profileDoc?.branch,
              phone: profileDoc?.phone || user.phoneNumber || undefined,
              email: profileDoc?.email || user.email || undefined,
              city: profileDoc?.city,
              isGuest: false,
              rememberMe: true,
              loggedInAt: new Date().toISOString(),
            };
          });
          setProfile((prev) => ({
            ...prev,
            name: profileDoc?.fullName || user.displayName || prev.name,
            phone:
              profileDoc?.phone ||
              user.phoneNumber ||
              (prev.phone === '0501234567' ? '' : prev.phone),
            email: profileDoc?.email || user.email || prev.email,
            city: profileDoc?.city || prev.city,
          }));
          if (cloudLoadedForRef.current !== user.uid) {
            const cloud = await loadUserData(user.uid);
            // Merge (never overwrite): local records saved before login or
            // offline survive, cloud records restore a fresh install, and
            // only explicit tombstones delete. Mark cloud-ready only AFTER
            // the merge so the change-sync effect cannot race ahead with an
            // empty local list and wipe the cloud copy.
            const allDeleted = [...new Set([...deletedIdsRef.current, ...cloud.deletedIds])];
            setDeletedIds(allDeleted);
            const hadLocal = warrantiesRef.current.length;
            // Sender recovery: an unclaimed transfer snapshot under this
            // account restores a warranty missing from device + cloud,
            // so publishing a transfer code can never lose the original.
            let cloudTransfers: PendingTransferRecord[] = [];
            try {
              cloudTransfers = await loadTransfers(user.uid);
            } catch {
              /* transfers stay local until next login */
            }
            const mergedWarranties = restoreMissingFromTransfers(
              mergeWithTombstones(warrantiesRef.current, cloud.warranties, allDeleted),
              cloudTransfers,
              allDeleted
            );
            const mergedClaims = mergeWithTombstones(
              claimsRef.current,
              cloud.claims,
              allDeleted
            );
            setWarranties(mergedWarranties);
            setClaims(mergedClaims);
            cloudLoadedForRef.current = user.uid;
            if (hadLocal === 0 && mergedWarranties.length > 0) {
              showToast(
                isEn
                  ? `Restored ${mergedWarranties.length} warranties from your account.`
                  : `تم استرجاع ${mergedWarranties.length} من ضماناتك من حسابك.`
              );
            }
            // Manual sync only (Hassan, 2026-12-28): login restores and
            // merges the account copy for display, but uploading waits
            // until he presses «مزامنة الآن» or «تحديث».
            const mergedPending = (() => {
              const byCode = new Map(pendingTransfersRef.current.map((r) => [r.code, r]));
              for (const r of cloudTransfers) {
                const prev = byCode.get(r.code);
                if (!prev) byCode.set(r.code, r);
                else if (r.claimed && !prev.claimed) byCode.set(r.code, { ...prev, ...r });
              }
              return [...byCode.values()];
            })();
            const marked = markTransferredOut(mergedWarranties, mergedPending, user.uid);
            if (marked !== mergedWarranties) setWarranties(marked);
            setPendingTransfers(mergedPending);
            // Transfer codes publish on explicit creation / manual sync.
            void registerPushNotifications(user.uid, (title, body) =>
              showToast(body ? `${title}: ${body}` : title)
            );
          }
        } catch {
          /* offline / Firebase not configured yet: local cache still shows */
        }
      })();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Manual sync only (Hassan, 2026-12-28): no sync on change, on
  // reconnect, or for transfer codes. Sync runs only when he presses
  // «مزامنة الآن» or the header «تحديث» button. Unsynced changes are
  // counted in the sync card as a warning instead.

  // Merchant answers to shared claims (merchantClaims): read-only live
  // mirror of merchantStatus/merchantReply into the local claim by id.
  // This uploads nothing; creating/deleting a claim publishes explicitly.
  useEffect(() => {
    const uid = portalSession?.accountId;
    if (!uid) return;
    // accountId may come from local storage before Firebase auth is
    // restored; (re)subscribe whenever the live auth user matches it.
    let unsubscribeClaims: (() => void) | undefined;
    let unsubscribeMaintenance: (() => void) | undefined;
    let unsubscribeLive: (() => void) | undefined;
    let unsubscribeConfirm: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubscribeClaims?.();
      unsubscribeClaims = undefined;
      unsubscribeMaintenance?.();
      unsubscribeMaintenance = undefined;
      unsubscribeLive?.();
      unsubscribeLive = undefined;
      unsubscribeConfirm?.();
      unsubscribeConfirm = undefined;
      if (!user || user.uid !== uid) return;
      // Store decisions on manual-warranty confirmation requests arrive
      // live; acceptance upgrades the badge to «موثق من المنشأة».
      try {
        unsubscribeConfirm = subscribeMyConfirmRequests(uid, (requests) => {
          if (requests.length === 0) return;
          const byWarranty = new Map<string, (typeof requests)[number]>();
          for (const r of requests) {
            const prev = byWarranty.get(r.warrantyId);
            if (!prev || r.createdAt > prev.createdAt) byWarranty.set(r.warrantyId, r);
          }
          setWarranties((prev) => {
            let changed = false;
            const next = prev.map((w) => {
              const req = byWarranty.get(w.id);
              if (!req) return w;
              if (w.storeConfirmed && req.status !== 'accepted') return w;
              const applied = applyConfirmDecision(w, req);
              if (JSON.stringify(applied) !== JSON.stringify(w)) changed = true;
              return applied;
            });
            return changed ? next : prev;
          });
        });
      } catch {
        /* rules not published yet: local state still shows */
      }
      // Live mirror (Hassan, 2026-12-30): merchant-side updates to this
      // account's warranties/claims/transfers appear instantly. Merge
      // is union-only with tombstones, so nothing local is wiped and
      // subscribing uploads nothing.
      try {
        unsubscribeLive = subscribeUserDataLive(uid, (data) => {
          const deleted = [...new Set([...deletedIdsRef.current, ...(data.deletedIds ?? [])])];
          if (data.deletedIds) setDeletedIds(deleted);
          if (data.warranties) {
            const cloudById = new Map(data.warranties.map((w) => [w.id, w]));
            const merged = mergeWithTombstones(warrantiesRef.current, data.warranties, deleted)
              .map((w) => {
                const cloud = cloudById.get(w.id);
                if (!cloud) return w;
                // Merchant-controlled states always win from the cloud.
                return {
                  ...w,
                  status: cloud.status ?? w.status,
                  consumerAcceptanceStatus: cloud.consumerAcceptanceStatus ?? w.consumerAcceptanceStatus,
                  consumerDecisionAt: cloud.consumerDecisionAt ?? w.consumerDecisionAt,
                  deliveryStatus: cloud.deliveryStatus ?? w.deliveryStatus,
                  serviceHistory: cloud.serviceHistory ?? w.serviceHistory,
                  auditLog: cloud.auditLog ?? w.auditLog,
                  storeConfirmed: cloud.storeConfirmed ?? w.storeConfirmed,
                  confirmedByMerchantName: cloud.confirmedByMerchantName ?? w.confirmedByMerchantName,
                  confirmedByMerchantUid: cloud.confirmedByMerchantUid ?? w.confirmedByMerchantUid,
                  confirmedAt: cloud.confirmedAt ?? w.confirmedAt,
                  confirmationRequestCode: cloud.confirmationRequestCode ?? w.confirmationRequestCode,
                  confirmationStatus: cloud.confirmationStatus ?? w.confirmationStatus,
                  confirmationRejectionReason: cloud.confirmationRejectionReason ?? w.confirmationRejectionReason,
                };
              });
            if (JSON.stringify(merged) !== JSON.stringify(warrantiesRef.current)) setWarranties(merged);
          }
          if (data.claims) {
            const merged = mergeWithTombstones(claimsRef.current, data.claims, deleted);
            if (JSON.stringify(merged) !== JSON.stringify(claimsRef.current)) setClaims(merged);
          }
          if (data.transfers) {
            const byCode = new Map(pendingTransfersRef.current.map((r) => [r.code, r]));
            for (const r of data.transfers) {
              const prev = byCode.get(r.code);
              if (!prev) byCode.set(r.code, r);
              else if (r.claimed && !prev.claimed) byCode.set(r.code, { ...prev, ...r });
            }
            const next = [...byCode.values()];
            if (JSON.stringify(next) !== JSON.stringify(pendingTransfersRef.current)) {
              setPendingTransfers(next);
              const marked = markTransferredOut(warrantiesRef.current, next, uid);
              if (marked !== warrantiesRef.current) setWarranties(marked);
            }
          }
        });
      } catch {
        /* rules not published yet: local state still shows */
      }
      // Schema compatibility check, silent unless a newer schema exists.
      void fetchSchemaVersion().then((v) => {
        if (v !== null && v > SCHEMA_VERSION) {
          showToast(
            isEn
              ? 'A newer app version is available. Please update ضماني الذكي.'
              : 'يتوفر إصدار أحدث من التطبيق، يرجى تحديث ضماني الذكي.',
            'error'
          );
        }
      });
      try {
        unsubscribeMaintenance = subscribeMaintenanceRecordsForConsumer(uid, (entries) => {
          setMerchantMaintenance((prev) => {
            const embedded = prev.filter((e) => e.id.startsWith('embedded:'));
            const next = [...entries, ...embedded];
            return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
          });
        });
      } catch {
        /* rules not published yet: local archive still shows */
      }
      try {
        unsubscribeClaims = subscribeMerchantClaimsForConsumer(uid, (updates) => {
          if (updates.length === 0) return;
          const embedded: SharedMaintenanceEntry[] = updates.flatMap((u) =>
            (u.maintenanceRecords ?? []).map((record) => ({
              id: `embedded:${record.id}`,
              warrantyId: u.warrantyId,
              merchantId: u.merchantId,
              claimId: u.id,
              record,
            }))
          );
          if (embedded.length > 0) {
            setMerchantMaintenance((prev) => {
              const shared = prev.filter((e) => !e.id.startsWith('embedded:'));
              const next = [...shared, ...embedded];
              return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
            });
          }
          const byId = new Map(updates.map((u) => [u.id, u]));
          setClaims((prev) => {
            let changed = false;
            const next = prev.map((claim) => {
              const update = byId.get(claim.id);
              if (!update) return claim;
              const merchantStatus = update.merchantStatus ?? claim.merchantStatus;
              const merchantReply =
                update.merchantReply !== undefined
                  ? update.merchantReply
                  : claim.merchantReply;
              const technicalReply =
                update.technicalReply !== undefined
                  ? update.technicalReply
                  : claim.technicalReply;
              const merchantUpdatedAt = update.updatedAt ?? claim.merchantUpdatedAt;
              const merchantId = claim.merchantId ?? update.merchantId;
              if (
                merchantStatus === claim.merchantStatus &&
                merchantReply === claim.merchantReply &&
                technicalReply === claim.technicalReply &&
                merchantUpdatedAt === claim.merchantUpdatedAt &&
                merchantId === claim.merchantId
              ) {
                return claim;
              }
              changed = true;
              return { ...claim, merchantStatus, merchantReply, technicalReply, merchantUpdatedAt, merchantId };
            });
            return changed ? next : prev;
          });
        });
      } catch {
        /* no live Firebase session yet: local claims still show */
      }
    });
    return () => {
      unsubscribeAuth();
      unsubscribeClaims?.();
      unsubscribeMaintenance?.();
      unsubscribeLive?.();
      unsubscribeConfirm?.();
    };
  }, [portalSession?.accountId]);

  useEffect(() => {
    saveMerchantOffers(offers);
  }, [offers]);

  useEffect(() => {
    saveMerchantBranches(branches);
  }, [branches]);

  useEffect(() => {
    saveMerchantSettings(merchantSettings);
  }, [merchantSettings]);

  useEffect(() => {
    saveSecurityAlerts(securityAlerts);
  }, [securityAlerts]);

  useEffect(() => {
    savePendingTransfers(pendingTransfers);
  }, [pendingTransfers]);

  const handleLogSecurityAlert = useCallback(
    (alert: Omit<SecurityAlertEvent, 'id' | 'createdAt'>) => {
      const event: SecurityAlertEvent = {
        ...alert,
        id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setSecurityAlerts((prev) => [event, ...prev.slice(0, 99)]);
    },
    []
  );

  const handleOpenMinistryReport = useCallback((ctx: MinistryReportContext) => {
    setMinistryReportContext(ctx);
  }, []);

  const handleUpdateInvoiceStatus = useCallback(
    (warrantyId: string, status: InvoiceLifecycleStatus) => {
      setWarranties((prev) =>
        prev.map((w) => (w.id === warrantyId ? { ...w, invoiceStatus: status } : w))
      );
      showToast(
        lang === 'ar'
          ? `تم تحديث حالة الفاتورة والضمان إلى: ${t.invoiceStatus[status]}`
          : `Invoice status updated to: ${t.invoiceStatus[status]}`
      );
    },
    [lang, t.invoiceStatus, showToast]
  );

  const handleSetProductImage = useCallback(
    (warrantyId: string, entry: { id: string; imageUrl: string } | null) => {
      setWarranties((prev) =>
        prev.map((w) =>
          w.id === warrantyId && !isArchiveOnly(w)
            ? appendAudit(
                {
                  ...w,
                  productImageId: entry?.id,
                  productImageUrl: entry?.imageUrl,
                },
                entry ? 'product_image_set' : 'product_image_removed',
                entry?.id
              )
            : w
        )
      );
      showToast(
        lang === 'ar'
          ? entry
            ? 'تم حفظ صورة المنتج مع الضمان ✅'
            : 'تمت إزالة صورة المنتج'
          : entry
            ? 'Product photo saved with the warranty ✅'
            : 'Product photo removed'
      );
    },
    [lang, showToast]
  );

  const handleAddServiceRecord = useCallback(
    (warrantyId: string, record: Omit<ServiceRecord, 'id' | 'createdAt'>) => {
      const entry: ServiceRecord = {
        ...record,
        id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: getTodayISODate(),
      };
      setWarranties((prev) =>
        prev.map((w) =>
          w.id === warrantyId && !isArchiveOnly(w)
            ? appendAudit(
                { ...w, serviceHistory: [entry, ...(w.serviceHistory ?? [])] },
                'service_record_added',
                entry.faultDescription
              )
            : w
        )
      );
      showToast(
        lang === 'ar' ? 'تم تسجيل عملية الصيانة في الأرشيف المعتمد' : 'Service record added'
      );
    },
    [lang, showToast]
  );

  const handleDeleteServiceRecord = useCallback(
    (warrantyId: string, recordId: string) => {
      setWarranties((prev) =>
        prev.map((w) =>
          w.id === warrantyId && !isArchiveOnly(w)
            ? appendAudit(
                { ...w, serviceHistory: (w.serviceHistory ?? []).filter((r) => r.id !== recordId) },
                'service_record_deleted'
              )
            : w
        )
      );
      showToast(lang === 'ar' ? 'تم حذف سجل الصيانة' : 'Service record deleted');
    },
    [lang, showToast]
  );

  /** Build a transfer record locally; nothing is shown or saved yet. */
  const buildPendingTransfer = useCallback(
    (warranty: Warranty, declarationText?: string): PendingTransferRecord => {
      // Cryptographic randomness: the code is the only secret guarding
      // the shared transfer doc, so Math.random() is not enough.
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const bytes = new Uint8Array(10);
      crypto.getRandomValues(bytes);
      const suffix = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
      const code = `DHM-TR-${new Date().getFullYear()}-${suffix}`;
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const fp =
        warranty.invoiceFingerprint ||
        computeInvoiceFingerprint({
          vatNumber: warranty.vatNumber,
          store: warranty.store,
          invoice: warranty.invoice,
          purchase: warranty.purchase,
        });
      const nowIso = new Date().toISOString();
      return {
        code,
        // Sender consent (text ج) saved on the transfer record and, via
        // buildSharedTransferDoc, inside the shared snapshot payload.
        ...buildSenderDeclarationFields({
          source: warranty,
          text: declarationText,
          uid: auth.currentUser?.uid || portalSessionRef.current?.accountId || '',
          nowIso,
        }),
        warrantyId: warranty.id,
        warrantySnapshot: warranty,
        fromOwner: profile.name || (lang === 'ar' ? 'المالك السابق' : 'Previous Owner'),
        originalInvoiceFingerprint: fp,
        createdAt: nowIso,
        expiresAt,
        claimed: false,
      };
    },
    [profile.name, lang]
  );

  const transferPublishError = useCallback(
    (error: unknown): string => {
      const code = (error as { code?: string })?.code ?? '';
      if (lang !== 'ar') {
        if (code === 'auth/no-session') return 'Sign in first: a transfer code can only be published from your account.';
        if (code.includes('permission-denied')) return 'The cloud refused to publish the transfer code (permission denied). Sign in with the warranty owner account and try again.';
        if (code.includes('unavailable') || code.includes('network')) return 'No internet connection, so the transfer code was not published. Reconnect and try again.';
        if (code === 'transfer/claimed') return 'This code was already used. Generate a new one.';
        if (code === 'transfer/expired') return 'This code has expired. Generate a new one.';
        return `Could not publish the transfer code${code ? ` (${code})` : ''}. It was not shown because it would not work for the recipient.`;
      }
      if (code === 'auth/no-session')
        return 'سجّل دخولك أولاً: كود النقل لا يُنشر إلا من حسابك، وبدون نشره لن يعمل عند المستلم.';
      if (code.includes('permission-denied'))
        return 'رفضت السحابة نشر كود النقل (لا توجد صلاحية). سجّل دخولك بحساب مالك الضمان وحاول مرة أخرى.';
      if (code.includes('unavailable') || code.includes('network'))
        return 'لا يوجد اتصال بالإنترنت، فلم يُنشر كود النقل. اتصل بالإنترنت وحاول مرة أخرى.';
      if (code === 'transfer/claimed') return 'هذا الكود استُخدم مسبقاً. أنشئ كوداً جديداً.';
      if (code === 'transfer/expired') return 'انتهت صلاحية هذا الكود. أنشئ كوداً جديداً.';
      return `تعذّر نشر كود النقل${code ? ` (${code})` : ''}. لم يُعرض الكود لأنه لن يعمل عند المستلم.`;
    },
    [lang]
  );

  /**
   * Publish first, show second: the code/QR appear only after the shared
   * doc is confirmed in transfers/{code}. On failure nothing is saved
   * locally and the sender sees the real reason — never a phantom code.
   */
  const publishAndShowTransfer = useCallback(
    async (rec: PendingTransferRecord, warranty: Warranty): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      if (!uid) {
        showToast(transferPublishError(Object.assign(new Error('no-session'), { code: 'auth/no-session' })), 'error');
        return false;
      }
      setTransferPublishing(true);
      showToast(lang === 'ar' ? 'جارٍ نشر كود النقل في حسابك…' : 'Publishing the transfer code…');
      try {
        await publishTransferCode(uid, rec);
      } catch (error) {
        setTransferPublishing(false);
        showToast(transferPublishError(error), 'error');
        return false;
      }
      setTransferPublishing(false);
      setPendingTransfers((prev) => [rec, ...prev.filter((r) => r.warrantyId !== warranty.id)]);
      setWarranties((prev) =>
        prev.map((w) =>
          w.id === warranty.id
            ? { ...w, pendingTransferCode: rec.code, pendingTransferExpiresAt: rec.expiresAt, invoiceFingerprint: rec.originalInvoiceFingerprint }
            : w
        )
      );
      setTransferModalWarrantyId(warranty.id);
      setTransferModalRecord(rec);
      showToast(
        lang === 'ar'
          ? 'نُشر كود النقل بنجاح، وهو جاهز الآن للاستلام.'
          : 'Transfer code published and ready to redeem.'
      );
      return true;
    },
    [lang, showToast, transferPublishError]
  );

  const transferForceNewRef = useRef(false);
  const startTransferForProduct = useCallback(
    (warranty: Warranty, declarationText?: string) => {
      const existing = pendingTransfers.find(
        (r) =>
          r.warrantyId === warranty.id &&
          !r.claimed &&
          new Date(r.expiresAt).getTime() > Date.now()
      );
      // A live code is reused only when it already carries the sender
      // declaration; a pre-declaration (or explicitly regenerated) code
      // is cancelled first so no transfer exists without consent saved.
      if (existing && !transferForceNewRef.current && existing.senderDeclarationAccepted) {
        void publishAndShowTransfer(existing, warranty);
        return;
      }
      transferForceNewRef.current = false;
      void (async () => {
        if (existing) {
          const uid = auth.currentUser?.uid;
          if (uid) await cancelTransferCode(uid, existing.code).catch(() => undefined);
          setPendingTransfers((prev) => prev.filter((r) => r.code !== existing.code));
        }
        await publishAndShowTransfer(buildPendingTransfer(warranty, declarationText), warranty);
      })();
    },
    [pendingTransfers, buildPendingTransfer, publishAndShowTransfer]
  );

  const handleOpenTransferModal = useCallback(
    (warranty: Warranty) => {
      if (transferPublishing) return;
      setSelectedWarrantyId(null);
      const siblings = sameInvoiceSiblings(warrantiesRef.current, warranty);
      setTransferSiblings(siblings);
      setTransferSelectedId(warranty.id);
      // Declaration phase first (text ج + mandatory consent); no code is
      // created or shown until the sender agrees.
      transferForceNewRef.current = false;
      setTransferModalWarrantyId(warranty.id);
      setTransferModalRecord(null);
    },
    [transferPublishing]
  );

  const handleConfirmTransferSelection = useCallback((declarationText?: string) => {
    const chosen =
      warrantiesRef.current.find((w) => w.id === transferSelectedId) ??
      transferSiblings[0];
    if (!chosen || transferPublishing) return;
    startTransferForProduct(chosen, declarationText);
  }, [transferSelectedId, transferSiblings, startTransferForProduct, transferPublishing]);

  const handleCancelTransfer = useCallback(
    async (warranty: Warranty) => {
      const rec = transferModalRecord;
      if (!rec || transferPublishing) return;
      const uid = auth.currentUser?.uid;
      if (uid) {
        try {
          await cancelTransferCode(uid, rec.code);
        } catch {
          showToast(
            lang === 'ar'
              ? 'تعذّر إلغاء الكود سحابياً. تحقق من الاتصال وحاول مرة أخرى؛ لم ينتقل أي منتج.'
              : 'Could not cancel the code. Check your connection; nothing was transferred.',
            'error'
          );
          return;
        }
      }
      // Cancelling touches no warranty card: every product stays put.
      setPendingTransfers((prev) => prev.filter((r) => r.code !== rec.code));
      setWarranties((prev) =>
        prev.map((w) => (w.id === warranty.id && w.pendingTransferCode === rec.code ? { ...w, pendingTransferCode: undefined, pendingTransferExpiresAt: undefined } : w))
      );
      setTransferModalWarrantyId(null);
      setTransferModalRecord(null);
      showToast(
        lang === 'ar'
          ? 'أُلغي كود النقل، وبقيت كل منتجات الفاتورة عندك دون تغيير.'
          : 'Transfer code cancelled; all invoice products stay with you.'
      );
    },
    [transferModalRecord, transferPublishing, lang, showToast]
  );

  const handleRegenerateTransfer = useCallback(
    (warranty: Warranty) => {
      if (transferPublishing) return;
      // A new code is a new transfer creation: fresh declaration consent
      // first, then the old code is cancelled and a new one published.
      transferForceNewRef.current = true;
      setTransferSiblings([warranty]);
      setTransferSelectedId(warranty.id);
      setTransferModalRecord(null);
      setTransferModalWarrantyId(warranty.id);
    },
    [transferPublishing]
  );

  const handleRedeemTransfer = useCallback(
    async (
      rawCode: string,
      newOwnerName?: string,
      channel: ClaimChannel = 'manual'
    ): Promise<{ ok: boolean; error?: string }> => {
      const raw = rawCode.trim();
      if (/^DHM-USER:/i.test(raw)) {
        return {
          ok: false,
          error:
            lang === 'ar'
              ? 'هذا رمزك الشخصي للكاشير (DHM-USER) وليس كود نقل ضمان. اطلب من البائع كود نقل يبدأ بـ DHM-TR.'
              : 'This is your personal cashier code (DHM-USER), not a warranty transfer code. Ask the seller for a DHM-TR code.',
        };
      }
      const cleaned = normalizeManualClaimCode(decodeTransferQRPayload(raw)?.code || raw) || (decodeTransferQRPayload(raw)?.code || raw).trim().toUpperCase();
      const ownerLabel =
        newOwnerName?.trim() || profile.name || (lang === 'ar' ? 'المشتري الجديد' : 'New Buyer');
      const errors: Record<string, string> =
        lang === 'ar'
          ? {
              'transfer/not-found':
                'لم يتم العثور على كود النقل. تأكد من الكود، واطلب من المرسل فتح التطبيق بعد التحديث ثم إعادة المحاولة.',
              'transfer/claimed': 'هذا الكود استُخدم مسبقاً ولا يمكن استخدامه مرة أخرى.',
              'transfer/expired': 'انتهت صلاحية كود النقل. اطلب من المرسل إنشاء كود جديد.',
              'transfer/own-code': 'هذا كود النقل الخاص بك، ولا يمكنك استلام ضمانك بنفسك.',
              'auth/no-session': 'سجّل دخولك أولاً لاستلام الضمان المنقول في حسابك.',
            }
          : {
              'transfer/not-found':
                'Transfer code not found. Check the code, and ask the sender to open the updated app, then try again.',
              'transfer/claimed': 'This code was already used and cannot be redeemed again.',
              'transfer/expired': 'This transfer code has expired. Ask the sender for a new code.',
              'transfer/own-code': 'This is your own transfer code; you cannot redeem your own warranty.',
              'auth/no-session': 'Sign in first to receive the transferred warranty in your account.',
            };

      // Preview first for every channel (link / QR / manual short
      // code): fetch without consuming, show details, and only the
      // preview's accept button burns the one-time token.
      try {
        const record = await fetchSharedTransfer(cleaned);
        const warranty: Warranty = {
          ...record.warrantySnapshot,
          consumerAcceptanceStatus: 'pending_acceptance',
        };
        if (isIssuedSnapshot(record.warrantySnapshot)) {
          setIssuedLink({ code: cleaned, record, warranty, channel });
          setIncomingModalState({ open: true, initialId: warranty.id });
        } else {
          setTransferPreview({ code: cleaned, record, warranty, channel, ownerLabel });
        }
        return { ok: true };
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        if (code !== 'transfer/not-found') {
          return {
            ok: false,
            error:
              errors[code] ??
              (lang === 'ar'
                ? 'تعذّر الوصول إلى كود النقل سحابياً. حدّث التطبيق وتحقق من الاتصال ثم حاول مجدداً.'
                : 'Could not reach the transfer code. Update the app, check your connection, and try again.'),
          };
        }
      }

      const record = pendingTransfers.find((r) => r.code.toUpperCase() === cleaned);
      if (!record) return { ok: false, error: errors['transfer/not-found'] };
      if (record.claimed) return { ok: false, error: errors['transfer/claimed'] };
      if (new Date(record.expiresAt).getTime() <= Date.now()) {
        return { ok: false, error: errors['transfer/expired'] };
      }
      setTransferPreview({
        code: cleaned,
        record: record as SharedTransferRecord,
        warranty: { ...record.warrantySnapshot, consumerAcceptanceStatus: 'pending_acceptance' },
        channel,
        ownerLabel,
        local: true,
      });
      return { ok: true };
    },
    [pendingTransfers, profile.name, lang, t.transfer.redeemSuccess, showToast]
  );
  redeemPreviewRef.current = (code, channel) => { void handleRedeemTransfer(code, undefined, channel).then((r) => { if (!r.ok && r.error) showToast(r.error, 'error'); }); };

  const threshold = profile.warningThresholdDays;
  const todayISO = getTodayISODate();

  // Soft-deleted (hidden) merchant warranties stay in the record/audit
  // and in the merchant copy, but leave every consumer surface.
  const visibleWarranties = useMemo(
    () => warranties.filter((w) => !isHiddenFromConsumer(w)),
    [warranties]
  );

  const stats = useMemo(
    () => computeDashboardStats(visibleWarranties, threshold),
    [visibleWarranties, threshold]
  );

  // «قيمة المشتريات» — detailed purchase-value breakdown of recorded
  // prices on the same visible set, recomputed on every live-sync
  // update of `warranties`.
  const purchaseDetails = useMemo(
    () => computePurchaseDetails(visibleWarranties),
    [visibleWarranties]
  );

  const warrantiesWithStatus = useMemo(
    () =>
      visibleWarranties.map((warranty) => ({
        warranty,
        status: getWarrantyStatus(warranty, threshold),
      })),
    [visibleWarranties, threshold]
  );

  const activeWarrantiesWithStatus = useMemo(
    () =>
      warrantiesWithStatus.filter(
        (item) => item.warranty.consumerAcceptanceStatus !== 'rejected'
      ),
    [warrantiesWithStatus]
  );

  const rejectedWarrantiesCount = useMemo(
    () => visibleWarranties.filter((w) => w.consumerAcceptanceStatus === 'rejected').length,
    [visibleWarranties]
  );

  // v83: do not filter the review list by session phone. These warranties are
  // already in the signed-in user's own visible list (the card button shows
  // for them), so filtering here made the review modal open empty/silent when
  // phone formats differed. The phone-match gate inside the modal still
  // protects acceptance itself.
  const incomingPendingWarranties = useMemo(
    () =>
      selectIncomingPendingWarranties(
        visibleWarranties,
        null,
        portalSession?.accountId || auth.currentUser?.uid || null
      ),
    [visibleWarranties, portalSession?.accountId]
  );

  // v113: classify phone-inbox items before counting or opening
  // anything. Used/expired/self-issued codes and items already in the
  // visible warranties never inflate «بانتظار القبول», and the tile
  // opens the list of actual pending invoices instead of redeeming the
  // first code blindly (which surfaced «الكود استُخدم مسبقاً» and made
  // the tile look dead, Hassan 2027-01-01).
  const currentAccountUid = portalSession?.accountId || auth.currentUser?.uid || null;
  const dismissedInboxCodes = useMemo(() => {
    const prefix = `${currentAccountUid ?? ''}:`;
    return new Set(
      dismissedInboxKeys
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length))
    );
  }, [dismissedInboxKeys, currentAccountUid]);
  const pendingInboxEntries = useMemo(
    () =>
      classifyPendingInbox(
        warrantyInboxItems,
        visibleWarranties,
        currentAccountUid,
        inboxChecks,
        dismissedInboxCodes
      ),
    [warrantyInboxItems, visibleWarranties, currentAccountUid, inboxChecks, dismissedInboxCodes]
  );
  const countableInboxEntries = useMemo(
    () => pendingInboxEntries.filter((e) => isCountableInboxStatus(e.status)),
    [pendingInboxEntries]
  );
  const pendingAcceptanceTotal = countPendingAcceptance(
    incomingPendingWarranties.length,
    pendingInboxEntries
  );

  // Inspect each unchecked inbox code once (read-only, never consumes
  // it) so dead codes drop out of the count with a clear reason.
  useEffect(() => {
    for (const entry of pendingInboxEntries) {
      const code = entry.item.code;
      if (entry.status !== 'checking' || inboxCheckInFlightRef.current.has(code)) continue;
      inboxCheckInFlightRef.current.add(code);
      void inspectSharedTransfer(code)
        .then(({ status, record }) => {
          const snapshot = record?.warrantySnapshot;
          setInboxChecks((prev) => ({
            ...prev,
            [code]: {
              status: status === 'ok' ? 'ready' : status,
              store: snapshot?.store,
              product: snapshot?.product,
              invoice: snapshot?.invoice,
              purchase: snapshot?.purchase,
              productImageUrl: snapshot ? (resolveWarrantyProductImage(snapshot).url ?? undefined) : undefined,
              ownerOrder: snapshot && showsOwnerOrder(snapshot) ? ownerOrderOf(snapshot) : undefined,
            },
          }));
        })
        .finally(() => {
          inboxCheckInFlightRef.current.delete(code);
        });
    }
  }, [pendingInboxEntries]);

  const handleReviewIncoming = useCallback((w?: Warranty) => {
    // A specific warranty card still opens its acceptance flow directly;
    // the tile/banner opens the pending list to choose from.
    if (w) {
      setIncomingModalState({ open: true, initialId: w.id });
      return;
    }
    // Retry previously unreachable checks when the list opens.
    setInboxChecks((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([, c]) => c.status !== 'unavailable'))
    );
    setPendingListOpen(true);
  }, []);

  const handleReviewPendingEntry = useCallback(
    (key: string) => {
      if (key.startsWith('warranty:')) {
        setPendingListOpen(false);
        setIncomingModalState({ open: true, initialId: key.slice('warranty:'.length) });
        return;
      }
      const code = key.slice('inbox:'.length);
      // Re-inspect at tap time: a code claimed since the list opened is
      // reclassified in place instead of failing with a bare error.
      void inspectSharedTransfer(code).then(({ status, record }) => {
        if (status !== 'ok') {
          setInboxChecks((prev) => ({
            ...prev,
            [code]: { status, store: prev[code]?.store, product: prev[code]?.product },
          }));
          if (status === 'unavailable') {
            showToast(
              lang === 'ar'
                ? 'تعذّر التحقق من هذا الضمان. تحقق من الاتصال وحاول مجدداً.'
                : 'Could not verify this warranty. Check your connection and try again.',
              'error'
            );
          }
          return;
        }
        void record;
        void handleRedeemTransfer(code, undefined, 'in_app').then((r) => {
          if (r.ok) {
            setPendingListOpen(false);
          } else if (r.error) {
            // v112 behaviour kept: never fail silently.
            showToast(r.error, 'error');
          }
        });
      });
    },
    [handleRedeemTransfer, showToast, lang]
  );

  const handleDismissPendingEntry = useCallback(
    (key: string) => {
      if (!key.startsWith('inbox:')) return;
      // Local hide only: no warranty, code or cloud data is deleted.
      const dismissKey = `${currentAccountUid ?? ''}:${key.slice('inbox:'.length)}`;
      setDismissedInboxKeys((prev) => {
        const next = prev.includes(dismissKey) ? prev : [...prev, dismissKey];
        try {
          localStorage.setItem('dhamani-dismissed-inbox-v1', JSON.stringify(next));
        } catch { /* hide still applies for this session */ }
        return next;
      });
    },
    [currentAccountUid]
  );

  const pendingListEntries = useMemo(
    () => [
      ...incomingPendingWarranties.map((w) => ({
        key: `warranty:${w.id}`,
        store: w.store,
        product: w.product,
        invoice: w.invoice,
        purchase: w.purchase,
        status: 'ready' as const,
        productImageUrl: resolveWarrantyProductImage(w).url ?? undefined,
        ownerOrder: showsOwnerOrder(w) ? ownerOrderOf(w) : undefined,
      })),
      ...pendingInboxEntries.map((entry) => ({
        key: `inbox:${entry.item.code}`,
        store: entry.check?.store ?? entry.item.store,
        product: entry.check?.product ?? entry.item.product,
        invoice: entry.check?.invoice,
        purchase: entry.check?.purchase,
        status: entry.status,
        productImageUrl: entry.check?.productImageUrl,
        ownerOrder: entry.check?.ownerOrder,
      })),
    ],
    [incomingPendingWarranties, pendingInboxEntries]
  );

  const recentItems = useMemo(
    () =>
      [...activeWarrantiesWithStatus.filter((i) => !isTransferredOut(i.warranty))]
        .sort((a, b) =>
          String(b.warranty?.purchase ?? '').localeCompare(String(a.warranty?.purchase ?? ''))
        )
        .slice(0, 3),
    [activeWarrantiesWithStatus]
  );

  const expiringSoonItems = useMemo(
    () =>
      activeWarrantiesWithStatus
        .filter(
          (item) =>
            item.status.key === 'warning' &&
            !isTransferredOut(item.warranty) &&
            item.warranty.consumerAcceptanceStatus !== 'pending_acceptance'
        )
        .sort((a, b) => a.status.remainDays - b.status.remainDays),
    [activeWarrantiesWithStatus]
  );

  const openClaims = useMemo(
    () => claims.filter((c) => c.status === 'under_review'),
    [claims]
  );

  // v115: «وصل جديد من متجر» — merchant-issued warranties that arrived
  // after the on-device baseline was taken are flagged on the dashboard
  // until the consumer acknowledges them. First run only records the
  // baseline (everything already present), so no flood of fake «new».
  useEffect(() => {
    if (seenStoreArrivals.baselineDone) return;
    if (warranties.length === 0) return;
    const next: SeenStoreArrivals = {
      baselineDone: true,
      ids: warranties.filter((w) => w.issuedByMerchant).map((w) => w.id),
    };
    saveSeenStoreArrivals(next);
    setSeenStoreArrivals(next);
  }, [warranties, seenStoreArrivals.baselineDone]);

  const newStoreArrivals = useMemo(
    () => computeNewStoreArrivals(warranties, seenStoreArrivals),
    [warranties, seenStoreArrivals]
  );

  const handleAcknowledgeStoreArrivals = useCallback(() => {
    setSeenStoreArrivals((prev) => {
      const next: SeenStoreArrivals = {
        baselineDone: true,
        ids: [...new Set([...prev.ids, ...warranties.filter((w) => w.issuedByMerchant).map((w) => w.id)])],
      };
      saveSeenStoreArrivals(next);
      return next;
    });
  }, [warranties]);

  const notificationItems = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    for (const warranty of warranties) {
      if (isTransferredOut(warranty)) {
        const id = `transfer-out:${warranty.id}:${warranty.transferReference ?? ''}`;
        const st = notificationStates[id] ?? {};
        const buyer = warranty.transferredToPhone
          ? maskPhone(warranty.transferredToPhone)
          : warranty.transferredToName || (isEn ? 'the new buyer' : 'المشتري الجديد');
        items.push({
          id,
          kind: 'transfer_out',
          title: isEn
            ? `Warranty ${warranty.product} transferred successfully to ${buyer}`
            : `تم نقل ضمان ${warranty.product} بنجاح إلى ${buyer}`,
          subtitle: isEn
            ? `Reference ${warranty.transferReference ?? '—'} · ${formatTransferDateTime(warranty.transferredOutAt, 'en')} (Riyadh) · kept in the Transferred tab as your archive copy`
            : `الرقم المرجعي ${warranty.transferReference ?? '—'} · ${formatTransferDateTime(warranty.transferredOutAt, 'ar')} بتوقيت الرياض · محفوظ في تبويب «منقولة» كإثبات أرشيفي`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      } else if (warranty.transferred && (warranty.transferHistory?.length ?? 0) > 0) {
        const h = warranty.transferHistory![0];
        const id = `transfer-in:${warranty.id}:${h.transferCode}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'transfer_in',
          title: isEn
            ? `You received a transferred warranty from ${h.fromOwner}`
            : `وصلك ضمان منقول من ${h.fromOwner}`,
          subtitle: isEn
            ? `${warranty.product} was added to your account · ${formatTransferDateTime(h.transferredAt, 'en')} (Riyadh)`
            : `أُضيف ${warranty.product} إلى حسابك · ${formatTransferDateTime(h.transferredAt, 'ar')} بتوقيت الرياض`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      }
    }

    for (const warranty of incomingPendingWarranties) {
      const id = `incoming:${warranty.id}`;
      const st = notificationStates[id] ?? {};
      items.push({
        id,
        kind: 'incoming_warranty',
        title: isEn
          ? `Incoming Warranty: ${warranty.product}`
          : `ضمان وارد بانتظار القبول: ${warranty.product}`,
        subtitle: isEn
          ? `Sent by ${warranty.store} · Invoice ${warranty.invoice || '—'} — Review & accept or reject`
          : `مرسل من ${warranty.store} · فاتورة ${warranty.invoice || '—'} — راجع البيانات للقبول أو الرفض`,
        warrantyId: warranty.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    for (const warranty of newStoreArrivals) {
      if (warranty.consumerAcceptanceStatus === 'pending_acceptance') continue;
      const id = `arrival:${warranty.id}`;
      const st = notificationStates[id] ?? {};
      items.push({
        id,
        kind: 'store_arrival',
        title: isEn
          ? `New from a store: ${warranty.product}`
          : `وصل جديد من متجر: ${warranty.product}`,
        subtitle: isEn
          ? `Issued by ${warranty.store} · Invoice ${warranty.invoice || '—'} — now saved in your warranties`
          : `صادر من ${warranty.store} · فاتورة ${warranty.invoice || '—'} — محفوظ الآن في ضماناتك`,
        warrantyId: warranty.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    for (const { warranty, status } of activeWarrantiesWithStatus) {
      if (warranty.consumerAcceptanceStatus === 'pending_acceptance') continue;
      if (isTransferredOut(warranty)) continue;
      const returnInfo = getReturnWindowStatus(warranty);
      if (returnInfo.active) {
        const id = `ret:${warranty.id}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'return_window',
          title: isEn
            ? `Return/Exchange Window: ${warranty.product}`
            : `مهلة الاستبدال والاسترجاع: ${warranty.product}`,
          subtitle: isEn
            ? returnInfo.remainDays === 0
              ? `Today is the last day of the 7-day return window at ${warranty.store}.`
              : `${returnInfo.remainDays} ${returnInfo.remainDays === 1 ? 'day' : 'days'} left in the 7-day return window at ${warranty.store}.`
            : returnInfo.remainDays === 0
              ? 'اليوم هو آخر يوم في مهلة 7 أيام للاستبدال أو الاسترجاع.'
              : `متبقي ${returnInfo.remainDays} ${returnInfo.remainDays === 1 ? 'يوم' : 'أيام'} في مهلة الـ 7 أيام لدى ${warranty.store}.`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      }

      // v115: graded expiry alerts — one item per stage (30, then 14,
      // then 3 days left), each with its own id so read/snooze state is
      // per-stage and stages never duplicate each other.
      const milestone = status.key === 'expired' ? null : expiryMilestone(status.remainDays);
      if (milestone) {
        const id = `milestone:${warranty.id}:${milestone}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'warning',
          title: isEn
            ? `Expiry alert (${milestone} days): ${warranty.product}`
            : `تنبيه انتهاء (${milestone} يوم): ${warranty.product}`,
          subtitle: isEn
            ? `${status.remainDays} day(s) left — ends ${formatDate(status.endDate)} · ${warranty.store}`
            : `باقي ${status.remainDays} يوم — ينتهي ${formatDate(status.endDate)} · ${warranty.store}`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      } else if (status.key === 'warning') {
        const id = `warn:${warranty.id}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'warning',
          title: isEn ? `Expiring Soon: ${warranty.product}` : `ينتهي قريباً: ${warranty.product}`,
          subtitle: `${formatRemaining(status)} — ${warranty.store}`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      } else if (status.key === 'expired') {
        const id = `exp:${warranty.id}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'expired',
          title: isEn ? `Expired Warranty: ${warranty.product}` : `ضمان منتهي: ${warranty.product}`,
          subtitle: `${formatRemaining(status)} — ${warranty.store}`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      }
    }

    for (const claim of openClaims) {
      const id = `claim:${claim.id}`;
      const st = notificationStates[id] ?? {};
      items.push({
        id,
        kind: 'claim',
        title: isEn
          ? `Claim Under Review: ${claim.warrantyProduct}`
          : `مطالبة قيد المراجعة: ${claim.warrantyProduct}`,
        subtitle: `${claim.refNumber} — ${claim.store}`,
        warrantyId: claim.warrantyId,
        claimId: claim.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    for (const offer of consumerOffers) {
      if (offer.status !== 'active' || (offer.validUntil && offer.validUntil < todayISO)) continue;
      if (
        offer.targetAudience === 'specific_phone' &&
        (!portalSession?.phone ||
          normalizePhoneNumber(offer.targetPhone) !== normalizePhoneNumber(portalSession.phone))
      ) {
        continue;
      }
      const id = `offer:${offer.id}`;
      const st = notificationStates[id] ?? {};
      items.push({
        id,
        kind: 'offer',
        title: isEn
          ? `Offer from ${offer.merchantName}: ${offer.title}`
          : `عرض من ${offer.merchantName}: ${offer.title}`,
        subtitle: isEn
          ? `Promo code: ${offer.promoCode} — Valid until ${formatDate(offer.validUntil)}`
          : `كود الخصم: ${offer.promoCode} — ساري حتى ${formatDate(offer.validUntil)}`,
        offerId: offer.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    return items;
  }, [
    warranties,
    incomingPendingWarranties,
    newStoreArrivals,
    activeWarrantiesWithStatus,
    openClaims,
    consumerOffers,
    notificationStates,
    todayISO,
    portalSession?.phone,
    isEn,
    formatRemaining,
    formatDate,
  ]);

  const unreadAlertsCount = useMemo(
    () => notificationItems.filter((item) => !item.isSnoozed && !item.isRead).length,
    [notificationItems]
  );

  // Automatic daily reminder check on consumer app open (local timezone)
  useEffect(() => {
    if (!portalSession || showFullAuth || portalSession.role !== 'consumer') return;
    if (autoAlertRanRef.current) return;
    autoAlertRanRef.current = true;
    if (!profile.notificationsEnabled) return;

    const alertedMap = loadAlertedMap();
    const pendingUrgent = notificationItems.filter(
      (item) =>
        !item.isSnoozed &&
        (item.kind === 'incoming_warranty' ||
          item.kind === 'warning' ||
          item.kind === 'return_window') &&
        alertedMap[item.id] !== todayISO
    );

    if (pendingUrgent.length === 0) return;

    const nextMap = { ...alertedMap };
    for (const item of pendingUrgent) {
      nextMap[item.id] = todayISO;
    }
    saveAlertedMap(nextMap);

    const summary =
      pendingUrgent.length === 1
        ? pendingUrgent[0].title
        : isEn
          ? `You have ${pendingUrgent.length} reminders for expiring warranties or return windows`
          : `لديك ${pendingUrgent.length} تذكيرات لضمانات تقترب من الانتهاء أو مهلة الاستبدال`;

    showToast(summary, 'success');

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(
          isEn ? 'Damani Smart — Warranty Reminder' : 'ضماني الذكي — تذكير بالضمان',
          {
            body: summary,
            dir: dir,
            lang: lang,
          }
        );
      } catch {
        // Ignore restricted notification environments
      }
    }
  }, [
    portalSession,
    showFullAuth,
    notificationItems,
    profile.notificationsEnabled,
    showToast,
    todayISO,
    isEn,
    dir,
    lang,
  ]);

  const filteredWarrantyItems = useMemo(() => {
    if (showRejectedWarranties) {
      return warrantiesWithStatus.filter(
        (item) => item.warranty.consumerAcceptanceStatus === 'rejected'
      );
    }
    const nonRejected = visibleWarranties.filter(
      (w) => w.consumerAcceptanceStatus !== 'rejected'
    );
    const filtered = filterAndSortWarranties(nonRejected, {
      query: searchQuery,
      status: statusFilter,
      category: categoryFilter,
      sort: sortBy,
      warningThresholdDays: threshold,
    });
    return filtered.map((warranty) => ({
      warranty,
      status: getWarrantyStatus(warranty, threshold),
    }));
  }, [
    showRejectedWarranties,
    warrantiesWithStatus,
    visibleWarranties,
    searchQuery,
    statusFilter,
    categoryFilter,
    sortBy,
    threshold,
  ]);

  const selectedItem = useMemo(
    () => warrantiesWithStatus.find((i) => i.warranty.id === selectedWarrantyId) ?? null,
    [warrantiesWithStatus, selectedWarrantyId]
  );

  const devicePageItem = useMemo(
    () => warrantiesWithStatus.find((i) => i.warranty.id === devicePageId) ?? null,
    [warrantiesWithStatus, devicePageId]
  );

  // v117: opening the device page must never fail silently. If the
  // warranty is not in the current list (stale card after a sync), tell
  // the user instead of setting an id that renders nothing.
  const openDevicePage = useCallback(
    (w: Warranty) => {
      if (warrantiesWithStatus.some((i) => i.warranty.id === w.id)) {
        setDevicePageId(w.id);
      } else {
        showToast(
          isEn
            ? 'Could not open the device page for this warranty. Please sync and try again.'
            : 'تعذّر فتح صفحة الجهاز لهذا الضمان. حدّث البيانات وحاول مرة أخرى.',
          'error'
        );
      }
    },
    [warrantiesWithStatus, isEn, showToast]
  );

  const triggerPrint = useCallback((payload: PrintPayload) => {
    setPrintPayload(payload);
    window.setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  const copyComplaintForWarranty = useCallback(
    async (warranty: Warranty, issue?: string) => {
      const text = generateMinistryComplaintText({
        store: warranty.branch ? `${warranty.store} (${warranty.branch})` : warranty.store,
        product: warranty.product,
        invoice: warranty.invoice,
        serialNumber: warranty.serialNumber,
        purchaseDateFormatted: formatArabicDate(warranty.purchase),
        issue,
        customerName: profile.name,
        customerPhone: profile.phone,
      });
      try {
        await navigator.clipboard.writeText(text);
        showToast(t.ministry.copiedReport);
      } catch {
        showToast(
          isEn
            ? 'Auto-copy failed — you can copy it from the Consumer Rights page.'
            : 'تعذر النسخ التلقائي — يمكنك نسخه من صفحة «اعرف حقك».',
          'error'
        );
      }
    },
    [profile.name, profile.phone, showToast, t.ministry.copiedReport, isEn]
  );

  const handleShareOrPrintWarranty = useCallback(
    async (
      warranty: Warranty,
      status: WarrantyStatusInfo,
      receipt: ReceiptAttachment | null
    ) => {
      const summary = isEn
        ? [
            `Warranty Card — Damani Smart`,
            `Product: ${warranty.product} (${warranty.brand})`,
            `Store: ${warranty.branch ? `${warranty.store} - ${warranty.branch}` : warranty.store}`,
            `Invoice No.: ${warranty.invoice || '—'}`,
            `Purchase Date: ${formatDate(warranty.purchase)}`,
            `Expiry Date: ${formatDate(status.endDate)} (${formatWarrantyStatus(status.key)})`,
          ].join('\n')
        : [
            `بطاقة ضمان — ضماني الذكي | Damani Smart`,
            `المنتج: ${warranty.product} (${warranty.brand})`,
            `المتجر: ${warranty.branch ? `${warranty.store} - ${warranty.branch}` : warranty.store}`,
            `رقم الفاتورة: ${warranty.invoice || '—'}`,
            `تاريخ الشراء: ${formatDate(warranty.purchase)}`,
            `انتهاء الضمان: ${formatDate(status.endDate)} (${formatWarrantyStatus(status.key)})`,
          ].join('\n');

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: isEn ? `Warranty: ${warranty.product}` : `ضمان ${warranty.product}`,
            text: summary,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }
      triggerPrint({ kind: 'warranty', warranty, status, receipt });
    },
    [triggerPrint, isEn, formatDate, formatWarrantyStatus]
  );

  const handleShareOrPrintClaim = useCallback(
    async (claim: Claim) => {
      const linkedWarranty = warranties.find((w) => w.id === claim.warrantyId);
      const receipt = linkedWarranty ? await getReceiptFromDB(linkedWarranty.id) : null;
      triggerPrint({ kind: 'claim', claim, warranty: linkedWarranty, receipt });
    },
    [warranties, triggerPrint]
  );

  const handleCopyComplaintForClaim = useCallback(
    async (claim: Claim) => {
      const linkedWarranty = warranties.find((w) => w.id === claim.warrantyId);
      const text = generateMinistryComplaintText({
        store: linkedWarranty?.branch
          ? `${claim.store} (${linkedWarranty.branch})`
          : claim.store,
        product: claim.warrantyProduct,
        invoice: claim.invoice,
        serialNumber: claim.serialNumber ?? linkedWarranty?.serialNumber,
        purchaseDateFormatted: linkedWarranty
          ? formatArabicDate(linkedWarranty.purchase)
          : formatArabicDate(claim.createdAt),
        issue: claim.issueDescription,
        customerName: profile.name,
        customerPhone: claim.contactPhone || profile.phone,
      });
      try {
        await navigator.clipboard.writeText(text);
        showToast(t.ministry.copiedReport);
      } catch {
        showToast(
          isEn ? 'Could not copy automatically to clipboard.' : 'تعذر النسخ التلقائي إلى الحافظة.',
          'error'
        );
      }
    },
    [warranties, profile.name, profile.phone, showToast, t.ministry.copiedReport, isEn]
  );

  const handleOpenAddForm = () => {
    setEditingWarrantyId(null);
    setFormInitialValues(emptyFormValues());
    setActiveView('add');
    setMobileMenuOpen(false);
  };

  const handleNavigate = (view: NavView) => {
    if (view === 'add' && activeView !== 'add') {
      setEditingWarrantyId(null);
      setFormInitialValues(emptyFormValues());
    }
    setActiveView(view);
  };

  const handleEditWarranty = (warranty: Warranty) => {
    if (isArchiveOnly(warranty)) {
      showToast(lang === 'ar' ? 'هذا الضمان منقول لمشتري جديد وهو أرشيف فقط، لا يمكن تعديله.' : 'Transferred warranty is archive-only and cannot be edited.', 'error');
      return;
    }
    if (isWarrantyLocked(warranty)) {
      showToast(lang === 'ar' ? 'شروط وملاحظات التاجر للقراءة فقط، يمكنك تعديل ملاحظتك الشخصية وسجل الصيانة فقط.' : 'Merchant terms/notes are read-only; only your personal note and service log can change.');
    }
    setSelectedWarrantyId(null);
    setEditingWarrantyId(warranty.id);
    setFormInitialValues(warrantyToFormValues(warranty, null));
    setActiveView('add');

    if (warranty.receiptMeta) {
      void getReceiptFromDB(warranty.id).then((loaded) => {
        if (!loaded) return;
        setFormInitialValues((prev) =>
          prev.invoice === warranty.invoice && prev.product === warranty.product
            ? { ...prev, receipt: loaded }
            : prev
        );
      });
    }
  };

  const handleConfirmScannedWarranty = (payload: {
    draft: ExtractedWarrantyDraft;
    extraDrafts?: ExtractedWarrantyDraft[];
    returnReminderEnabled: boolean;
    receipt?: ReceiptAttachment;
    declarationAccepted?: boolean;
    declarationTexts?: string[];
  }) => {
    // SD1 merchant warranty: no save without the customer declaration.
    if (payload.draft.source === 'smart_qr' && !payload.declarationAccepted) {
      showToast(lang === 'ar'
        ? 'اقرأ الإقرار القانوني وفعّل الموافقة أولاً لحفظ ضمان المنشأة.'
        : 'Read the legal declaration and tick consent first.', 'error');
      return;
    }
    // One invoice may carry several products: each draft becomes its own
    // warranty card (own serial, same store/invoice), transferable alone.
    const drafts = [payload.draft, ...(payload.extraDrafts ?? [])];
    const added: Warranty[] = [];
    for (const [draftIndex, draft] of drafts.entries()) {
    const dupSerial = findDuplicateSerial([...warranties, ...added], draft.serialNumber);
    if (dupSerial) {
      handleLogSecurityAlert({
        kind: 'duplicate_serial',
        store: draft.store,
        invoice: draft.invoice,
        vatNumber: draft.vatNumber,
        serialNumber: draft.serialNumber,
        message: t.antiFraud.duplicateSerialAlert,
      });
      showToast(t.antiFraud.duplicateSerialAlert, 'error');
      return;
    }

    const dupInvoiceMatch = findDuplicateInvoice([...warranties, ...added], {
      vatNumber: draft.vatNumber,
      store: draft.store,
      invoice: draft.invoice,
      purchase: draft.purchase,
    });
    const dupInvoice =
      dupInvoiceMatch && !isUnspecifiedValue(draft.invoice) && isSameInvoiceDuplicate(dupInvoiceMatch, draft)
        ? dupInvoiceMatch
        : undefined;
    if (dupInvoice) {
      handleLogSecurityAlert({
        kind: 'duplicate_invoice',
        store: draft.store,
        invoice: draft.invoice,
        vatNumber: draft.vatNumber,
        message: t.antiFraud.duplicateInvoiceAlert,
      });
      showToast(t.antiFraud.duplicateInvoiceAlert, 'error');
      return;
    }

    // Every product card gets a guaranteed-unique id: a shared id
    // would make transfer/sync treat two products as one card.
    let newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    while ([...warranties, ...added].some((w) => w.id === newId)) {
      newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    const receiptMeta = payload.receipt
      ? {
          name: payload.receipt.name,
          mimeType: payload.receipt.mimeType,
          sizeBytes: payload.receipt.sizeBytes,
        }
      : undefined;

    if (payload.receipt) {
      void saveReceiptToDB(newId, payload.receipt);
    }

    const cleanedPrice = draft.price.trim()
      ? String(Number.parseFloat(draft.price))
      : '';
    const purchaseDate = draft.purchase.trim() || getTodayISODate();
    const fingerprint = isUnspecifiedValue(draft.invoice)
      ? ''
      : computeInvoiceFingerprint({
          vatNumber: draft.vatNumber,
          store: draft.store,
          invoice: draft.invoice,
          purchase: purchaseDate,
        });

    const newWarranty: Warranty = {
      id: newId,
      product: draft.product.trim(),
      brand: draft.brand.trim() || (lang === 'ar' ? 'غير محدد' : 'Unspecified'),
      store: draft.store.trim(),
      branch: draft.branch.trim() || undefined,
      invoice: draft.invoice.trim(),
      vatNumber: draft.vatNumber?.trim() || undefined,
      vatAmount: draft.vatAmount?.trim() || undefined,
      invoiceTime: draft.invoiceTime?.trim() || undefined,
      zatcaSignaturePresent: draft.zatcaSignaturePresent,
      verificationStatus: draft.verificationStatus,
      verificationIssues: draft.verificationIssues,
      invoiceFingerprint: fingerprint,
      invoiceStatus: 'valid',
      serialNumber: draft.serialNumber.trim() || undefined,
      partNumber: draft.partNumber?.trim() || undefined,
      storePhone: draft.storePhone?.trim() || undefined,
      warrantyTerms: draft.terms?.trim() || undefined,
      merchantCR: draft.merchantCR?.trim() || undefined,
      merchantCity: draft.merchantCity?.trim() || undefined,
      merchantAddress: draft.merchantAddress?.trim() || undefined,
      purchase: purchaseDate,
      months: draft.warrantyDays && draft.warrantyDays > 0 ? 0 : Math.max(1, Number(draft.months) || 1),
      warrantyDays: draft.warrantyDays && draft.warrantyDays > 0 ? draft.warrantyDays : undefined,
      price: cleanedPrice,
      category: draft.category,
      notes:
        draft.source === 'smart_qr'
          ? (lang === 'ar' ? 'ضمان كامل من التاجر عبر باركود الضمان الذكي' : 'Full merchant warranty via Smart Warranty QR') + (draft.terms ? ` — ${draft.terms}` : '')
          : draft.source === 'zatca_qr'
            ? lang === 'ar'
              ? 'تمت الإضافة عبر مسح رمز ZATCA الإلكتروني'
              : 'Added via ZATCA QR scan'
            : '',
      receiptMeta,
      returnReminderEnabled: payload.returnReminderEnabled,
      verifiedStore: draft.verifiedStore,
      ...(draft.source === 'smart_qr'
        ? {
            // Merchant declaration carried in the SD1 payload, if present.
            ...(draft.productCondition ? { productCondition: draft.productCondition } : {}),
            ...(draft.conditionNotes ? { conditionNotes: draft.conditionNotes } : {}),
            ...(draft.merchantDeclarationAccepted
              ? {
                  merchantDeclarationAccepted: true,
                  merchantDeclarationVersion: draft.merchantDeclarationVersion,
                  merchantHasSerialNumber: draft.merchantHasSerialNumber,
                  merchantDeclarationText: draft.merchantDeclarationText,
                  merchantAcceptedAt: draft.merchantAcceptedAt,
                  merchantAcceptedByUid: draft.merchantAcceptedByUid,
                }
              : {}),
            ...buildCustomerDeclarationFields({
              type: 'merchant_to_customer',
              source: draft,
              text: payload.declarationTexts?.[draftIndex],
              uid: auth.currentUser?.uid || portalSession?.accountId || '',
              phone: portalSession?.phone || profile.phone,
              nowIso: new Date().toISOString(),
            }),
            claimChannel: 'qr' as const,
          }
        : {}),
      zatcaLocked: draft.source === 'zatca_qr' ? true : undefined,
      createdAt: getTodayISODate(),
    };

    if (draft.verificationStatus === 'warning') {
      handleLogSecurityAlert({
        kind: 'suspicious_invoice',
        store: newWarranty.store,
        invoice: newWarranty.invoice,
        vatNumber: newWarranty.vatNumber,
        message: t.verification.warning,
      });
    }

    added.push(newWarranty);
    }
    setWarranties((prev) => [...added, ...prev]);
    setActiveView('warranties');
    showToast(
      lang === 'ar'
        ? added.length > 1
          ? `تم حفظ ${added.length} ضمانات من نفس الفاتورة بنجاح`
          : 'تم حفظ الضمان تلقائياً بنجاح'
        : added.length > 1
          ? `Saved ${added.length} warranties from the same invoice`
          : 'Warranty saved successfully'
    );
    void notifyInvoiceAccepted(
      lang === 'ar'
        ? `تم قبول فاتورة ${added[0]?.store || ''} وحفظ ضمان ${added[0]?.product || ''}`
        : `Invoice accepted and warranty saved for ${added[0]?.product || ''}`
    );
  };

  const handleSaveWarrantyForm = (values: WarrantyFormValues) => {
    // Locked (verified/transferred): core data can never change here,
    // even if a caller bypasses the read-only form. Notes only + audit.
    if (editingWarrantyId) {
      const existing = warranties.find((w) => w.id === editingWarrantyId);
      if (existing && isArchiveOnly(existing)) {
        showToast(lang === 'ar' ? 'هذا الضمان منقول لمشتري جديد وهو أرشيف فقط، لا يمكن تعديله.' : 'Transferred warranty is archive-only and cannot be edited.', 'error');
        setEditingWarrantyId(null);
        setActiveView('warranties');
        return;
      }
      if (existing && isWarrantyLocked(existing)) {
        setWarranties((prev) =>
          prev.map((w) => (w.id === existing.id ? applyLockedEdit(w, { consumerNote: values.consumerNote ?? '' }) : w))
        );
        showToast(
          lang === 'ar'
            ? 'تم حفظ ملاحظتك الشخصية. شروط وملاحظات التاجر ثابتة للقراءة فقط.'
            : 'Personal note saved. Merchant terms/notes stay read-only.'
        );
        setEditingWarrantyId(null);
        setFormInitialValues(emptyFormValues());
        setActiveView('warranties');
        return;
      }
    }
    const dupSerial = findDuplicateSerial(
      warranties,
      values.serialNumber,
      editingWarrantyId ?? undefined
    );
    if (dupSerial) {
      handleLogSecurityAlert({
        kind: 'duplicate_serial',
        store: values.store,
        invoice: values.invoice,
        vatNumber: values.vatNumber,
        serialNumber: values.serialNumber,
        message: t.antiFraud.duplicateSerialAlert,
      });
      showToast(t.antiFraud.duplicateSerialAlert, 'error');
      return;
    }

    const dupInvoiceMatch = findDuplicateInvoice(
      warranties,
      {
        vatNumber: values.vatNumber,
        store: values.store,
        invoice: values.invoice,
        purchase: values.purchase,
      },
      editingWarrantyId ?? undefined
    );
    const dupInvoice =
      dupInvoiceMatch && isSameInvoiceDuplicate(dupInvoiceMatch, values) ? dupInvoiceMatch : undefined;
    if (dupInvoice) {
      handleLogSecurityAlert({
        kind: 'duplicate_invoice',
        store: values.store,
        invoice: values.invoice,
        vatNumber: values.vatNumber,
        message: t.antiFraud.duplicateInvoiceAlert,
      });
      showToast(t.antiFraud.duplicateInvoiceAlert, 'error');
      return;
    }

    const cleanedPrice = values.price.trim()
      ? String(Number.parseFloat(values.price))
      : '';

    const receiptMeta = values.receipt
      ? {
          name: values.receipt.name,
          mimeType: values.receipt.mimeType,
          sizeBytes: values.receipt.sizeBytes,
        }
      : values.receiptMeta;

    const fingerprint = computeInvoiceFingerprint({
      vatNumber: values.vatNumber,
      store: values.store,
      invoice: values.invoice,
      purchase: values.purchase,
    });

    if (editingWarrantyId) {
      if (values.receipt) {
        void saveReceiptToDB(editingWarrantyId, values.receipt);
      } else if (!values.receiptMeta) {
        void deleteReceiptFromDB(editingWarrantyId);
      }

      setWarranties((prev) =>
        prev.map((w) =>
          w.id === editingWarrantyId
            ? {
                ...w,
                product: values.product.trim(),
                brand: values.brand.trim(),
                store: values.store.trim(),
                branch: values.branch.trim() || undefined,
                invoice: values.invoice.trim(),
                vatNumber: values.vatNumber?.trim() || undefined,
                invoiceFingerprint: fingerprint,
                serialNumber: values.serialNumber.trim() || undefined,
                storePhone: values.storePhone.trim() || undefined,
                purchase: values.purchase.trim(),
                months: values.durationUnit === 'days' ? 0 : Number(values.months),
                warrantyDays: values.durationUnit === 'days' ? Math.trunc(Number(values.days)) : undefined,
                price: cleanedPrice,
                category: values.category,
                notes: values.notes.trim(),
                returnReminderEnabled: values.returnReminderEnabled,
                receiptMeta,
                receipt: undefined,
                imageUrl: values.imageUrl,
              }
            : w
        )
      );
      showToast(lang === 'ar' ? 'تم تحديث بيانات الضمان بنجاح' : 'Warranty updated');
    } else {
      const newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      if (values.receipt) {
        void saveReceiptToDB(newId, values.receipt);
      }

      const newWarranty: Warranty = {
        id: newId,
        product: values.product.trim(),
        brand: values.brand.trim(),
        store: values.store.trim(),
        branch: values.branch.trim() || undefined,
        invoice: values.invoice.trim(),
        vatNumber: values.vatNumber?.trim() || undefined,
        invoiceFingerprint: fingerprint,
        invoiceStatus: 'valid',
        serialNumber: values.serialNumber.trim() || undefined,
        storePhone: values.storePhone.trim() || undefined,
        purchase: values.purchase.trim(),
        months: values.durationUnit === 'days' ? 0 : Number(values.months),
        warrantyDays: values.durationUnit === 'days' ? Math.trunc(Number(values.days)) : undefined,
        price: cleanedPrice,
        category: values.category,
        notes: values.notes.trim(),
        returnReminderEnabled: values.returnReminderEnabled,
        receiptMeta,
        createdAt: getTodayISODate(),
      };
      setWarranties((prev) => [newWarranty, ...prev]);
      showToast(lang === 'ar' ? 'تمت إضافة الضمان بنجاح' : 'Warranty added successfully');
      void notifyInvoiceAccepted(
        lang === 'ar'
          ? `تم قبول فاتورة ${newWarranty.store || ''} وحفظ ضمان ${newWarranty.product}`
          : `Invoice accepted and warranty saved for ${newWarranty.product}`
      );
    }

    setEditingWarrantyId(null);
    setFormInitialValues(emptyFormValues());
    setActiveView('warranties');
  };

  const handleStartClaim = (warranty?: Warranty) => {
    if (warranty && isArchiveOnly(warranty)) {
      showToast(lang === 'ar' ? 'هذا الضمان منقول لمشتري جديد، لا يمكن تقديم مطالبة عليه.' : 'Transferred warranty cannot be claimed.', 'error');
      return;
    }
    setSelectedWarrantyId(null);
    setClaimModalState({ open: true, warrantyId: warranty?.id });
  };

  const handleCreateClaim = (payload: {
    warrantyId: string;
    type: ClaimTypeKey;
    contactPhone: string;
    issueDescription: string;
    attachmentName?: string;
  }) => {
    const warranty = warranties.find((w) => w.id === payload.warrantyId);
    if (!warranty) return;

    const today = getTodayISODate();
    const newClaim: Claim = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      refNumber: generateClaimRef(claims),
      warrantyId: warranty.id,
      warrantyProduct: warranty.product,
      warrantyBrand: warranty.brand,
      store: warranty.store,
      invoice: warranty.invoice,
      serialNumber: warranty.serialNumber,
      type: payload.type,
      status: 'under_review',
      issueDescription: payload.issueDescription,
      contactPhone: payload.contactPhone,
      merchantId: warranty.merchantId,
      vatNumber: warranty.vatNumber,
      invoiceNumber: warranty.invoice,
      productName: warranty.product,
      purchaseDate: warranty.purchase,
      expiryDate: getWarrantyStatus(warranty).endDateIso,
      transferId: warranty.transferReference || warranty.pendingTransferCode || undefined,
      attachmentName: payload.attachmentName,
      createdAt: today,
      updatedAt: today,
    };

    setClaims((prev) => [newClaim, ...prev]);
    // Audit trail on the warranty itself (claim_created = تم رفع مطالبة صيانة).
    setWarranties((prev) => prev.map((w) => w.id === warranty.id ? {
      ...w,
      auditLog: [...(w.auditLog ?? []), {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: 'claim_created',
        at: new Date().toISOString(),
        details: newClaim.refNumber,
      }],
    } : w));
    setClaimModalState({ open: false });
    setActiveView('claims');
    if (!newClaim.merchantId) {
      showToast(
        isEn
          ? `Claim ${newClaim.refNumber} created successfully`
          : `تم إنشاء المطالبة رقم ${newClaim.refNumber}`
      );
    }
    // Warranty issued by a merchant: send the claim to that merchant's
    // account too. Failure keeps the claim on this device only and is
    // said plainly instead of pretending the merchant received it.
    if (newClaim.merchantId) {
      const consumerUid = portalSession?.accountId;
      if (!consumerUid) {
        showToast(
          isEn
            ? 'Claim saved on this device. Sign in to send it to the merchant.'
            : 'حُفظت المطالبة على جهازك. سجّل دخولك لإرسالها إلى التاجر.',
          'error'
        );
      } else {
        void publishMerchantClaim(newClaim, consumerUid).then(() => {
          showToast(
            isEn
              ? 'Maintenance claim sent to the store successfully. The reply will reach you in the app'
              : 'تم إرسال مطالبة الصيانة للمتجر بنجاح، وسيتم الرد عليك عبر التطبيق'
          );
        }).catch(() => {
          showToast(
            isEn
              ? 'Claim saved on this device, but sending it to the merchant failed. Check your connection.'
              : 'حُفظت المطالبة على جهازك، لكن تعذّر إرسالها إلى التاجر. تأكد من اتصالك وحاول لاحقاً.',
            'error'
          );
        });
      }
    }
  };

  const handleUpdateClaimStatus = (claimId: string, status: ClaimStatusKey) => {
    const today = getTodayISODate();
    setClaims((prev) =>
      prev.map((c) => (c.id === claimId ? { ...c, status, updatedAt: today } : c))
    );
    showToast(isEn ? 'Claim status updated' : 'تم تحديث حالة المطالبة');
  };

  const handleSnoozeNotification = (notificationId: string) => {
    const tomorrow = getTomorrowISODate();
    setNotificationStates((prev) => ({
      ...prev,
      [notificationId]: { ...prev[notificationId], snoozedUntil: tomorrow },
    }));
    showToast(isEn ? 'Reminder snoozed until tomorrow' : 'تم تأجيل التنبيه حتى الغد');
  };

  const handleMarkNotificationRead = (notificationId: string) => {
    setNotificationStates((prev) => ({
      ...prev,
      [notificationId]: { ...prev[notificationId], read: true },
    }));
  };

  const handleMarkAllNotificationsRead = () => {
    setNotificationStates((prev) => {
      const next = { ...prev };
      for (const item of notificationItems) {
        if (!item.isSnoozed) {
          next[item.id] = { ...next[item.id], read: true };
        }
      }
      return next;
    });
    showToast(isEn ? 'All alerts marked as read' : 'تم تحديد جميع التنبيهات كمقروءة');
  };

  const handleExportCSV = () => {
    const csv = buildWarrantiesCSV(warranties, threshold);
    triggerFileDownload(
      csv,
      `dhamani-warranties-${getTodayISODate()}.csv`,
      'text/csv;charset=utf-8'
    );
    showToast(isEn ? 'Warranties exported as CSV' : 'تم تصدير جدول الضمانات بصيغة CSV');
  };

  const handleExportJSON = async () => {
    const hydratedWarranties = await Promise.all(
      warranties.map(async (w) => {
        if (!w.receiptMeta) return w;
        const receipt = await getReceiptFromDB(w.id);
        return receipt ? { ...w, receipt } : w;
      })
    );
    const payload = createBackupPayload(profile, hydratedWarranties, claims);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `dhamani-backup-${getTodayISODate()}.json`,
      'application/json;charset=utf-8'
    );
    showToast(isEn ? 'Backup exported successfully' : 'تم تصدير النسخة الاحتياطية بنجاح');
  };

  const handleImportJSON = (jsonText: string) => {
    const parsed = parseBackupPayload(jsonText);
    if (!parsed) {
      showToast(isEn ? 'Invalid backup file.' : 'ملف النسخة الاحتياطية غير صالح.', 'error');
      return;
    }

    const sanitizedWarranties = parsed.warranties.map((w) => {
      if (w.receipt) {
        void saveReceiptToDB(w.id, w.receipt);
        const { receipt, ...rest } = w;
        return {
          ...rest,
          receiptMeta: rest.receiptMeta ?? {
            name: receipt.name,
            mimeType: receipt.mimeType,
            sizeBytes: receipt.sizeBytes,
          },
        };
      }
      return w;
    });

    setProfile(parsed.profile);
    // Import must never rewrite locked/archive core data already held.
    setWarranties(sanitizedWarranties.filter((w) => !deletedIdsRef.current.includes(w.id)).map((w) => {
      const existing = warranties.find((x) => x.id === w.id);
      return existing && isWarrantyLocked(existing) ? existing : w;
    }));
    setClaims(parsed.claims.filter((c) => !deletedIdsRef.current.includes(c.id)));
    showToast(isEn ? 'Backup imported successfully' : 'تم استيراد النسخة الاحتياطية بنجاح');
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;

    if (confirmAction.kind === 'delete_warranty') {
      const target = warrantiesRef.current.find((w) => w.id === confirmAction.id);
      if (target && (target.issuedByMerchant || target.transferred)) {
        // Soft delete: hide from the consumer UI only. The original
        // record stays in the audit log and in the merchant's copy;
        // no tombstone, no cloud deletion, receipt kept.
        setWarranties((prev) =>
          prev.map((w) => (w.id === target.id ? hideWarrantyFromConsumer(w) : w))
        );
        setSelectedWarrantyId(null);
        showToast(isEn ? 'Hidden from your view. The original record is kept in the audit log and merchant copy.' : 'أُخفي من واجهتك، وبقي السجل الأصلي محفوظاً في سجل التدقيق ونسخة التاجر.');
        setConfirmAction(null);
        return;
      }
      // Owner may delete their own invoice/warranty even while active or
      // locked (verified/transferred/store-issued), after the strict
      // typed confirmation. Editing locked core data stays locked; only
      // the account owner can delete, and Firestore rules already limit
      // delete to the owner.
      addTombstones([confirmAction.id]);
      void deleteReceiptFromDB(confirmAction.id);
      setWarranties((prev) => prev.filter((w) => w.id !== confirmAction.id));
      setSelectedWarrantyId(null);
      showToast(isEn ? 'Warranty deleted' : 'تم حذف الضمان');
    } else if (confirmAction.kind === 'delete_claim') {
      const target = claimsRef.current.find((c) => c.id === confirmAction.id);
      addTombstones([confirmAction.id]);
      setClaims((prev) => prev.filter((c) => c.id !== confirmAction.id));
      showToast(isEn ? 'Claim deleted' : 'تم حذف ملف المطالبة');
      // Remove the merchant's shared copy too, when one was published.
      if (target?.merchantId && portalSession?.accountId) {
        void deleteMerchantClaim(confirmAction.id).catch(() => {
          if (!target.merchantStatus) return;
          showToast(
            isEn
              ? 'Claim deleted here, but deleting the merchant copy failed.'
              : 'حُذفت المطالبة من جهازك، لكن تعذّر حذف نسختها لدى التاجر.',
            'error'
          );
        });
      }
    } else if (confirmAction.kind === 'clear_all') {
      // Root cause of «deleted invoices come back on refresh»: clearing
      // only wiped this device, so the next sync merged the cloud copy
      // straight back. Tombstone every current record first; sync then
      // deletes them from the cloud too and they never return.
      addTombstones([
        ...warrantiesRef.current.map((w) => w.id),
        ...claimsRef.current.map((c) => c.id),
      ]);
      if (portalSession?.accountId) {
        for (const c of claimsRef.current.filter((x) => x.merchantId)) {
          void deleteMerchantClaim(c.id).catch(() => undefined);
        }
      }
      void clearAllReceiptsFromDB();
      clearAllStoredKeys();
      setWarranties([]);
      setClaims([]);
      setNotificationStates({});
      setStatusFilter('all');
      setCategoryFilter('all');
      setSearchQuery('');
      showToast(isEn ? 'All data deleted. Press sync to delete it from the cloud too.' : 'تم حذف جميع البيانات. اضغط «مزامنة الآن» لحذفها من السحابة أيضاً.');
    }

    setConfirmAction(null);
  };

  const confirmDialogConfig = useMemo(() => {
    if (!confirmAction) return null;
    switch (confirmAction.kind) {
      case 'delete_warranty': {
        const target = warranties.find((w) => w.id === confirmAction.id);
        const locked = target ? isWarrantyLocked(target) : false;
        const active = target ? getWarrantyStatus(target, profile.warningThresholdDays || 30).key !== 'expired' : false;
        if (target && (target.issuedByMerchant || target.transferred)) {
          return {
            title: isEn ? 'Hide warranty from your view?' : 'إخفاء الضمان من واجهتك؟',
            description: isEn
              ? `"${confirmAction.label}" will be hidden from your consumer view only. The original record stays in the audit log and in the merchant's copy, and is not deleted from the cloud.`
              : `سيُخفى «${confirmAction.label}» من واجهتك كمستهلك فقط، ويبقى السجل الأصلي محفوظاً في سجل التدقيق ونسخة التاجر، ولن يُحذف من السحابة.`,
            confirmLabel: isEn ? 'Hide warranty' : 'إخفاء الضمان',
            tone: 'danger' as const,
            requireTypedWord: isEn ? 'DELETE' : 'حذف',
          };
        }
        return {
          title: isEn ? 'Delete invoice / warranty permanently?' : 'حذف الفاتورة / الضمان نهائياً؟',
          description: isEn
            ? `You are about to permanently delete "${confirmAction.label}"${active ? ' while it is still active' : ''}${locked ? ' (verified/transferred/store-issued and locked against editing)' : ''} and its attached receipt. This is final, cannot be undone, and will also delete it from your cloud account when you press sync. Only you, the account owner, can do this.`
            : `ستحذف «${confirmAction.label}»${active ? ' وهو ما زال سارياً' : ''}${locked ? ' (موثّق/منقول/صادر من متجر ومقفل ضد التعديل)' : ''} والفاتورة المرفقة به نهائياً. الحذف نهائي ولا يمكن التراجع عنه، وسيُحذف من حسابك السحابي عند ضغطك المزامنة. الحذف بيدك أنت صاحب الحساب فقط.`,
          confirmLabel: isEn ? 'Delete permanently' : 'حذف نهائي',
          tone: 'danger' as const,
          requireTypedWord: isEn ? 'DELETE' : 'حذف',
        };
      }
      case 'delete_claim':
        return {
          title: isEn ? 'Confirm Claim Deletion' : 'تأكيد حذف المطالبة',
          description: isEn
            ? `Are you sure you want to delete claim ${confirmAction.label}? This cannot be undone.`
            : `هل أنت متأكد من حذف ملف المطالبة رقم ${confirmAction.label}؟ لا يمكن التراجع عن هذا الإجراء.`,
          confirmLabel: isEn ? 'Delete Claim' : 'حذف المطالبة',
          tone: 'danger' as const,
        };
      case 'clear_all':
        return {
          title: isEn ? 'Clear All Local Data' : 'مسح جميع البيانات نهائياً',
          description: isEn
            ? 'This permanently deletes all warranties, claims, and attachments. They will also be deleted from your cloud account when you press sync, and will not come back on refresh or another device. Exporting a backup first is recommended.'
            : 'سيحذف هذا كل الضمانات والمطالبات والمرفقات نهائياً، وسيُحذف من حسابك السحابي أيضاً عند ضغطك المزامنة، ولن يرجع بعد تحديث أو على جهاز ثانٍ. يُنصح بتصدير نسخة احتياطية أولاً.',
          confirmLabel: isEn ? 'Delete All Permanently' : 'حذف الكل نهائياً',
          tone: 'danger' as const,
          requireTypedWord: isEn ? 'DELETE' : 'حذف',
        };
    }
  }, [confirmAction, isEn, warranties, profile.warningThresholdDays]);

  const handleFilterFromDashboard = (status: 'active' | 'warning' | 'expired' | 'transferred') => {
    setStatusFilter(status);
    setCategoryFilter('all');
    setSearchQuery('');
    setActiveView('warranties');
  };

  const handleOpenPortal = (initialRole: PortalRole = 'merchant') => {
    setPortalAuthInitialRole(initialRole);
  handleOpenPortalRef.current = handleOpenPortal;
    setPortalAuthOpen(true);
  };

  const handleOpenFullAuth = (role: PortalRole) => {
    setPortalAuthOpen(false);
    setPortalAuthInitialRole(role);
    setShowFullAuth(true);
  };

  const handlePortalLogin = (session: PortalSession) => {
    setPortalSession(session);
    if (session.accountId) {
      cloudLoadedForRef.current = session.accountId;
      void saveUserProfile(session).catch(() => undefined);
      void registerPushNotifications(session.accountId, (title, body) =>
        showToast(body ? `${title}: ${body}` : title)
      );
    }
    setPortalAuthOpen(false);
    setShowFullAuth(false);

    if (session.role === 'merchant') {
      setLastMerchantSession(null);
      showToast(
        isEn
          ? `Signed into Business Portal: ${session.merchantName}`
          : `تم الدخول إلى بوابة الشركات: ${session.merchantName}`
      );
    } else {
      if (!session.isGuest && (session.fullName || session.phone || session.email || session.city)) {
        setProfile((prev) => ({
          ...prev,
          name: session.fullName || prev.name,
          phone: session.phone || prev.phone,
          email: session.email || prev.email,
          city: session.city || prev.city,
        }));
      }
      if (session.isGuest) {
        setActiveView('dashboard');
        showToast(isEn ? 'Entered in Guest Browsing Mode' : 'تم الدخول في وضع التصفح كزائر');
      } else {
        // Auto-deliver any pending warranties issued by merchants to this phone number
        const synced = syncPendingWarrantiesForConsumer({
          consumerPhone: session.phone || '',
          warranties,
        });
        if (synced.newlyDeliveredCount > 0) {
          setWarranties(synced.updated);
        }

        const normPhone = normalizePhoneNumber(session.phone);
        const linkedCount = synced.updated.filter(
          (w) => normalizePhoneNumber(w.consumerPhone) === normPhone && Boolean(normPhone)
        ).length;

        if (synced.newlyDeliveredCount > 0) {
          showToast(
            isEn
              ? `Welcome! ${synced.newlyDeliveredCount} pending store warranties have been delivered to your account.`
              : `مرحباً! تم تسليم ${synced.newlyDeliveredCount} ضمانات معلّقة من المتاجر إلى حسابك تلقائياً.`
          );
        } else {
          showToast(
            linkedCount > 0
              ? isEn
                ? `Welcome ${session.fullName || ''} — ${linkedCount} digital warranties linked to your number`
                : `مرحباً ${session.fullName || ''} — لديك ${linkedCount} ضمانات رقمية مرتبطة برقمك`
              : isEn
                ? `Welcome ${session.fullName || ''} — signed in as Individual`
                : `مرحباً ${session.fullName || ''} — تم تسجيل دخولك كأفراد`
          );
        }
        setActiveView('dashboard');
      }
    }
  };

  const handleDeleteAccount = async () => {
    const uid = portalSession?.accountId;
    if (!uid || !auth.currentUser) throw Object.assign(new Error('no-session'), { code: 'auth/no-session' });
    await deleteMyCloudData(uid);
    await deleteUser(auth.currentUser);
    clearAllStoredKeys();
    await clearAllReceiptsFromDB().catch(() => undefined);
    cloudLoadedForRef.current = null;
    setWarranties([]);
    setClaims([]);
    setPortalSession(null);
    setPrivacyOpen(false);
    setShowFullAuth(true);
    showToast(isEn ? 'Your account and data were deleted.' : 'تم حذف حسابك وبياناتك نهائياً.');
  };

  const handleSharePublicVerification = async (warranty: Warranty, status: WarrantyStatusInfo) => {
    const uid = portalSession?.accountId;
    if (!uid) { showToast(isEn ? 'Sign in first.' : 'سجّل دخولك أولاً.', 'error'); return; }
    try {
      const token = await publishPublicVerification(uid, {
        store: warranty.store,
        product: warranty.product,
        status: `${status.label} · ${VERIFICATION_LABELS[verificationLevel(warranty)][isEn ? 'en' : 'ar']}`.slice(0, 40),
        expiryDate: status.endDateIso,
        brand: warranty.brand,
        zatcaVerified: verificationLevel(warranty) === 'zatca',
      });
      const url = `${getSiteBaseUrl()}?verify=${token}`;
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      showToast(isEn ? 'Public verification link copied (no personal data).' : 'نُسخ رابط التحقق العام (دون أي بيانات شخصية).');
    } catch {
      showToast(isEn ? 'Could not publish the verification link yet.' : 'تعذّر نشر رابط التحقق حالياً.', 'error');
    }
  };


  const handleRequestStoreConfirmation = async (
    warranty: Warranty
  ): Promise<{ code: string; url: string } | null> => {
    const uid = portalSession?.accountId;
    if (!uid) {
      showToast(isEn ? 'Sign in first to request store confirmation.' : 'سجّل دخولك أولاً لطلب تأكيد المتجر.', 'error');
      return null;
    }
    try {
      const request = await createManualConfirmRequest(uid, warranty);
      setWarranties((prev) =>
        prev.map((w) =>
          w.id === warranty.id
            ? {
                ...w,
                confirmationStatus: 'pending' as const,
                confirmationRequestCode: request.code,
                confirmationRequestedAt: request.createdAt,
                confirmationRejectionReason: undefined,
              }
            : w
        )
      );
      showToast(
        isEn
          ? 'Confirmation request created; send the link to the store.'
          : 'أُنشئ طلب التأكيد، أرسل الرابط للمتجر.'
      );
      return { code: request.code, url: merchantConfirmUrl(request.code) };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      showToast(
        code === 'permission-denied'
          ? isEn
            ? 'Confirmation requests are not enabled on the server yet.'
            : 'طلبات التأكيد لم تُفعَّل على الخادم بعد، جرّب بعد قليل.'
          : isEn
            ? 'Could not create the confirmation request. Check your connection.'
            : 'تعذّر إنشاء طلب التأكيد، تحقق من الاتصال وحاول مجدداً.',
        'error'
      );
      return null;
    }
  };

  const handleLogoutPortal = () => {
    void signOut(auth).catch(() => undefined);
    cloudLoadedForRef.current = null;
    setPortalAuthOpen(false);
    setPortalSession(null);
    setPortalAuthInitialRole('consumer');
    setShowFullAuth(true);
    showToast(isEn ? 'Signed out successfully' : 'تم تسجيل الخروج بنجاح');
  };

  const handleContinueAsGuest = () => {
    // No guest entry in the real version: a real account is required.
    setShowFullAuth(true);
  };

  const [merchantRefreshing, setMerchantRefreshing] = useState(false);
  const merchantRefreshingRef = useRef(false);
  const refreshIssuedStatuses = useCallback(async (): Promise<number> => {
    const pending = warrantiesRef.current.filter((w) => w.issuedByMerchant && w.claimCode && (w.consumerAcceptanceStatus ?? 'pending_acceptance') === 'pending_acceptance');
    if (!pending.length) return 0;
    const results = await checkIssuedLinkStatuses(pending.map((w) => w.claimCode!));
    if (!results.length) return 0;
    const byCode = new Map(results.map((r) => [r.code, r]));
    const nowIso = new Date().toISOString();
    setWarranties((prev) => prev.map((w) => {
      const r = w.claimCode ? byCode.get(w.claimCode) : undefined;
      if (!r) return w;
      return { ...w, ...(r.decision === 'accepted' && r.declaration ? r.declaration : {}), consumerAcceptanceStatus: r.decision, consumerRejectionReason: r.decision === 'rejected' ? (r.reason || w.consumerRejectionReason) : w.consumerRejectionReason, consumerDecisionAt: r.claimedAt || nowIso, updatedAt: nowIso };
    }));
    return results.length;
  }, []);
  const handleMerchantRefresh = useCallback(async () => {
    if (merchantRefreshingRef.current) return;
    merchantRefreshingRef.current = true;
    setMerchantRefreshing(true);
    try {
      const uid = portalSessionRef.current?.accountId;
      if (uid) {
        // «تحديث» also (re)publishes this store's offers so customers
        // receive them, and pulls offers published from another device.
        for (const offer of offersRef.current) {
          await publishOffer(uid, { ...offer, merchantUid: uid }).catch(() => undefined);
        }
        const cloudOffers = await fetchMerchantOffers(uid).catch(() => [] as MerchantOffer[]);
        if (cloudOffers.length) setOffers((prev) => mergeOffers(prev, cloudOffers));
      }
      const changed = await refreshIssuedStatuses();
      showToast(changed ? (isEn ? `Updated ${changed} consumer decision(s)` : `تم تحديث ${changed} قرار مستهلك`) : (isEn ? 'Business data refreshed' : 'تم تحديث بيانات المنشأة'));
    } finally { merchantRefreshingRef.current = false; setMerchantRefreshing(false); }
  }, [refreshIssuedStatuses, isEn, showToast]);
  // Opening the merchant portal reads issued-link outcomes (read-only;
  // sync/upload still happens only on the user's press).
  const merchantStatusCheckedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (portalSession?.role !== 'merchant' || !portalSession.accountId) return;
    if (merchantStatusCheckedForRef.current === portalSession.accountId) return;
    merchantStatusCheckedForRef.current = portalSession.accountId;
    void refreshIssuedStatuses().catch(() => undefined);
  }, [portalSession?.role, portalSession?.accountId, refreshIssuedStatuses]);

  // Offers: opening the merchant portal publishes this store's existing
  // device-only offers (they were created to be sent) and pulls its
  // cloud offers; opening a consumer account fetches store offers so
  // they appear in «عروض المتاجر» and notifications. No server push on
  // the free plan — arrival is on app open / refresh, stated in the UI.
  const offersLoadedForRef = useRef<string | null>(null);
  useEffect(() => {
    let unsubscribeInbox: (() => void) | undefined;
    const unsubscribeInboxAuth = onAuthStateChanged(auth, (user) => {
      unsubscribeInbox?.();
      unsubscribeInbox = undefined;
      if (!user) { setWarrantyInboxItems([]); return; }
      unsubscribeInbox = subscribeWarrantyInbox(
        portalSession?.phoneConflict ? undefined : portalSession?.phone || profile.phone,
        setWarrantyInboxItems
      );
    });
    return () => { unsubscribeInbox?.(); unsubscribeInboxAuth(); };
  }, [portalSession?.phone, portalSession?.phoneConflict, profile.phone]);

  useEffect(() => {
    const uid = portalSession?.accountId;
    if (!uid || portalSession?.isGuest) return;
    const key = `${portalSession.role}:${uid}`;
    if (offersLoadedForRef.current === key) return;
    offersLoadedForRef.current = key;
    if (portalSession.role === 'merchant') {
      void (async () => {
        for (const offer of offersRef.current) {
          await publishOffer(uid, { ...offer, merchantUid: uid }).catch(() => undefined);
        }
        const cloudOffers = await fetchMerchantOffers(uid).catch(() => [] as MerchantOffer[]);
        if (cloudOffers.length) setOffers((prev) => mergeOffers(prev, cloudOffers));
      })();
    } else {
      // Live offers (Hassan, 2026-12-30): subscribe once Firebase auth
      // matches the saved session, so a merchant publishing an offer
      // reaches this customer instantly — no refresh, no restart. The
      // previous one-time fetch also ran before auth was restored on
      // app open, failed silently, and was never retried.
      let unsubscribeOffers: (() => void) | undefined;
      const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
        unsubscribeOffers?.();
        unsubscribeOffers = undefined;
        if (!user || user.uid !== uid) return;
        void saveUserProfile(portalSession).catch(() => undefined);
        unsubscribeOffers = subscribeOffersForConsumer(portalSession.phoneConflict ? undefined : portalSession.phone, (fetched) => {
          setRemoteOffers(fetched);
        });
        void fetchMyOfferRedemptions(uid)
          .then(setOfferRedemptions)
          .catch(() => undefined);
      });
      return () => {
        unsubscribeAuth();
        unsubscribeOffers?.();
      };
    }
  }, [portalSession]);

  const handleSaveIssuedWarranty = useCallback(
    (newWarranty: Warranty) => {
      setWarranties((prev) => [newWarranty, ...prev.filter((w) => w.id !== newWarranty.id)]);
      showToast(
        newWarranty.deliveryStatus === 'pending_claim'
          ? isEn
            ? `Warranty ${newWarranty.id} saved (pending customer sign-up)`
            : `تم حفظ الضمان (${newWarranty.id}) بحالة معلّق بانتظار تسجيل العميل`
          : isEn
            ? `Warranty ${newWarranty.id} issued — send the accept link via WhatsApp or show the QR`
            : `تم إصدار الضمان (${newWarranty.id}) — أرسل رابط القبول للعميل واتساب أو اعرض QR`
      );
    },
    [isEn, showToast]
  );

  const openIssuedLink = useCallback(
    async (code: string, channel: ClaimChannel = 'link') => {
      try {
        const record = await fetchSharedTransfer(code);
        if (!isIssuedSnapshot(record.warrantySnapshot)) {
          showToast(isEn ? 'This link is not a store invoice link.' : 'هذا الرابط ليس رابط فاتورة متجر.', 'error');
          return;
        }
        const warranty: Warranty = {
          ...record.warrantySnapshot,
          consumerAcceptanceStatus: 'pending_acceptance',
        };
        setIssuedLink({ code, record, warranty, channel });
        setIncomingModalState({ open: true, initialId: warranty.id });
      } catch (error) {
        const errCode = (error as { code?: string })?.code ?? '';
        if (errCode === 'transfer/expired') { setExpiredLinkPage(true); return; }
        const msg =
          errCode === 'transfer/expired'
            ? isEn
              ? 'This invoice link has expired (valid 24 hours). Ask the store to send a new link.'
              : 'انتهت صلاحية رابط الفاتورة (صالح 24 ساعة). اطلب من المتجر إرسال رابط جديد.'
            : errCode === 'transfer/claimed'
              ? isEn
                ? 'This invoice link was already used and cannot be used again.'
                : 'هذا رابط الفاتورة استُخدم مسبقاً ولا يمكن استخدامه مرة أخرى.'
              : errCode === 'transfer/own-code'
                ? isEn
                  ? 'This is your store link; the consumer must open it from their individual account.'
                  : 'هذا رابط متجرك؛ المستهلك يفتحه من حسابه الفرد.'
                : errCode === 'auth/no-session'
                  ? isEn
                    ? 'Sign in with your individual account to review the invoice.'
                    : 'سجّل دخولك بحسابك الفرد لمراجعة الفاتورة.'
                  : isEn
                    ? 'Invoice link not found. Ask the store to resend it from the updated app.'
                    : 'لم يتم العثور على رابط الفاتورة. اطلب من المتجر إعادة إرساله من التطبيق المحدّث.';
        showToast(msg, 'error');
      }
    },
    [isEn, showToast]
  );

  useEffect(() => {
    if (!pendingIssuedCode) return;
    if (!portalSession?.accountId) {
      setPortalAuthInitialRole('consumer');
      setShowFullAuth(true);
      return;
    }
    const code = pendingIssuedCode;
    setPendingIssuedCode(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('i');
      window.history.replaceState({}, '', url.toString());
    } catch { /* link cleanup is best-effort */ }
    void openIssuedLink(code);
  }, [pendingIssuedCode, portalSession?.accountId, openIssuedLink]);

  const handleClaimIssuedWarranty = useCallback(
    (rawPayloadOrCode: string) => {
      const issuedCode =
        parseIssuedCodeFromUrl(rawPayloadOrCode.split('?')[1] || '') ||
        normalizeManualClaimCode(rawPayloadOrCode);
      if (issuedCode) {
        void openIssuedLink(issuedCode, 'qr');
        return;
      }
      const result = claimIssuedWarrantyByQROrCode({
        rawInput: rawPayloadOrCode,
        consumerPhone: portalSession?.phone || profile.phone,
        existingWarranties: warranties,
      });

      if (!result.ok || !result.warranty) {
        const msg =
          result.errorCode === 'expired'
            ? isEn
              ? 'This warranty pickup QR has expired.'
              : 'انتهت صلاحية رمز استلام هذا الضمان.'
            : isEn
              ? 'Could not find or verify this warranty pickup QR.'
              : 'تعذر العثور على هذا الضمان أو التحقق من رمزه.';
        showToast(msg, 'error');
        return;
      }

      const claimed = result.warranty;
      setWarranties((prev) => [claimed, ...prev.filter((w) => w.id !== claimed.id)]);
      setIncomingModalState({ open: true, initialId: claimed.id });
      showToast(
        isEn
          ? `Review the invoice from ${claimed.store}, then accept or reject it.`
          : `راجع الفاتورة الصادرة من ${claimed.store}، ثم اقبلها أو ارفضها.`
      );
    },
    [portalSession?.phone, profile.phone, warranties, isEn, showToast, openIssuedLink]
  );

  useEffect(() => {
    if (!pendingIssuedClaim) return;
    if (!portalSession?.accountId) {
      setPortalAuthInitialRole('consumer');
      setShowFullAuth(true);
      return;
    }
    const payload = pendingIssuedClaim;
    setPendingIssuedClaim(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('c');
      window.history.replaceState({}, '', url.toString());
    } catch { /* link cleanup is best-effort */ }
    handleClaimIssuedWarranty(payload);
  }, [pendingIssuedClaim, portalSession?.accountId, handleClaimIssuedWarranty]);

  const handleAcceptIncomingWarranty = useCallback(
    async (warranty: Warranty, enteredPhone?: string, declarationText?: string) => {
      const phoneCheck = validateAcceptPhone({
        entered: enteredPhone,
        consumerPhone: warranty.consumerPhone,
        accountPhone: portalSession?.phone || profile.phone,
      });
      if (!phoneCheck.ok) {
        showToast(isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR, 'error');
        return;
      }
      const declaration = buildCustomerDeclarationFields({
        type: 'merchant_to_customer',
        source: warranty,
        text: declarationText,
        uid: auth.currentUser?.uid || portalSession?.accountId || '',
        phone: portalSession?.phone || profile.phone || phoneCheck.entered,
        nowIso: new Date().toISOString(),
      });
      if (issuedLink && warranty.id === issuedLink.warranty.id) {
        const label = profile.name || (isEn ? 'Consumer' : 'المستهلك');
        try {
          const record = await claimSharedTransfer(issuedLink.code, label, 'accepted', undefined, phoneCheck.entered, { channel: issuedLink.channel, declaration });
          const nowIso = declaration.acceptedAt;
          const copy = buildAcceptedIssuedWarranty(
            record,
            portalSession?.phone || profile.phone || '',
            nowIso,
            `w-iss-${Date.now().toString(36)}`,
            issuedLink.channel,
            declaration
          );
          setWarranties((prev) => [copy, ...prev.filter((w) => w.id !== copy.id)]);
          setIssuedLink(null);
          setIncomingModalState({ open: false, initialId: null });
          setActiveView('warranties');
          showToast(
            isEn
              ? `Invoice from ${copy.store} accepted; warranty saved in your account.`
              : `تم قبول فاتورة ${copy.store} وحفظ الضمان في حسابك.`
          );
        } catch (error) {
          const errCode = (error as { code?: string })?.code ?? '';
          showToast(
            errCode === 'transfer/phone-mismatch'
              ? isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR
              : errCode === 'transfer/expired'
              ? isEn
                ? 'This invoice link has expired (valid 24 hours). Ask the store for a new link.'
                : 'انتهت صلاحية رابط الفاتورة (صالح 24 ساعة). اطلب من المتجر رابطاً جديداً.'
              : errCode === 'transfer/claimed'
                ? isEn
                  ? 'This invoice link was already used.'
                  : 'هذا رابط الفاتورة استُخدم مسبقاً.'
                : isEn
                  ? 'Could not accept the invoice. Check your connection and try again.'
                  : 'تعذّر قبول الفاتورة. تحقق من الاتصال وحاول مرة أخرى.',
            'error'
          );
        }
        return;
      }
      // Banner acceptance must also write the decision to the shared
      // issued-link doc, otherwise the merchant record stays pending.
      if (warranty.claimCode) {
        try { await claimSharedTransfer(warranty.claimCode, profile.name || (isEn ? 'Consumer' : 'المستهلك'), 'accepted', undefined, phoneCheck.entered, { channel: 'banner', declaration }); }
        catch (e) {
          if ((e as {code?:string})?.code === 'transfer/phone-mismatch') {
            showToast(isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR, 'error');
            return;
          }
          if ((e as {code?:string})?.code !== 'transfer/claimed' && (e as {code?:string})?.code !== 'transfer/own-code') { /* local decision stands; merchant refresh retries via link */ }
        }
      }
      const accepted = acceptIncomingWarranty(warranty, declaration);
      setWarranties((prev) => prev.map((w) => (w.id === accepted.id ? accepted : w)));
      setNotificationStates((prev) => ({
        ...prev,
        [`incoming:${warranty.id}`]: { read: true },
      }));
      setShowRejectedWarranties(false);
      if (incomingPendingWarranties.length <= 1) {
        setIncomingModalState({ open: false, initialId: null });
      }
      setActiveView('warranties');
      showToast(
        isEn
          ? `Warranty "${warranty.product}" accepted and verified in My Warranties!`
          : `تم قبول ضمان «${warranty.product}» وتحديث حالته إلى «مقبول وموثّق» في ضماناتي!`
      );
    },
    [incomingPendingWarranties.length, isEn, showToast, issuedLink, profile.name, profile.phone, portalSession?.phone, portalSession?.accountId]
  );

  const handleAcceptTransferPreview = useCallback(
    async (_warranty: Warranty, enteredPhone?: string, declarationText?: string) => {
      if (!transferPreview) return;
      const { code, record, channel, ownerLabel, local } = transferPreview;
      const nowIso = new Date().toISOString();
      const declaration = buildCustomerDeclarationFields({
        type: 'peer_to_peer',
        source: record.warrantySnapshot,
        text: declarationText,
        uid: auth.currentUser?.uid || portalSession?.accountId || '',
        phone: portalSession?.phone || profile.phone,
        nowIso,
      });
      try {
        const claimed = local
          ? record
          : await claimSharedTransfer(code, ownerLabel, 'accepted', undefined, enteredPhone, { channel, declaration });
        const copy = buildTransferredWarranty(
          claimed,
          ownerLabel,
          nowIso,
          `w-tr-${Date.now().toString(36)}`,
          `${lang === 'ar' ? 'تم نقل الملكية بتاريخ' : 'Ownership transferred on'} ${formatTransferDateTime(nowIso, lang)}`,
          channel,
          declaration
        );
        setWarranties((prev) => [copy, ...prev.filter((w) => w.id !== copy.id)]);
        setPendingTransfers((prev) => [
          { ...claimed, claimed: true, claimedBy: ownerLabel, claimedByUid: auth.currentUser?.uid, claimedAt: nowIso },
          ...prev.filter((r) => r.code !== claimed.code),
        ]);
        setTransferPreview(null);
        showToast(t.transfer.redeemSuccess);
        setActiveView('warranties');
      } catch (error) {
        const errCode = (error as { code?: string })?.code ?? '';
        showToast(
          errCode === 'transfer/claimed'
            ? (lang === 'ar' ? 'هذا الكود استُخدم مسبقاً ولا يمكن استخدامه مرة أخرى.' : 'This code was already used and cannot be redeemed again.')
            : errCode === 'transfer/expired'
              ? (lang === 'ar' ? 'انتهت صلاحية كود النقل. اطلب من المرسل إنشاء كود جديد.' : 'This transfer code has expired. Ask the sender for a new code.')
              : errCode === 'transfer/phone-mismatch'
                ? (isEn ? PHONE_MISMATCH_EN : PHONE_MISMATCH_AR)
                : (lang === 'ar' ? 'تعذّر قبول الضمان. تحقق من الاتصال وحاول مرة أخرى.' : 'Could not accept the warranty. Check your connection and try again.'),
          'error'
        );
        if (errCode === 'transfer/claimed' || errCode === 'transfer/expired') setTransferPreview(null);
      }
    },
    [transferPreview, lang, isEn, showToast, t.transfer.redeemSuccess, portalSession?.accountId, portalSession?.phone, profile.phone]
  );

  const handleRejectIncomingWarranty = useCallback(
    async (warranty: Warranty, reason: string) => {
      if (issuedLink && warranty.id === issuedLink.warranty.id) {
        const label = profile.name || (isEn ? 'Consumer' : 'المستهلك');
        try {
          await claimSharedTransfer(issuedLink.code, label, 'rejected', reason, undefined, { channel: issuedLink.channel });
          setIssuedLink(null);
          setIncomingModalState({ open: false, initialId: null });
          showToast(
            isEn
              ? 'Invoice rejected; it was not added to your warranties.'
              : 'تم رفض الفاتورة ولم تُضف إلى ضماناتك.',
            'error'
          );
        } catch (error) {
          const errCode = (error as { code?: string })?.code ?? '';
          showToast(
            errCode === 'transfer/expired'
              ? isEn
                ? 'This invoice link has expired (valid 24 hours).'
                : 'انتهت صلاحية رابط الفاتورة (صالح 24 ساعة).'
              : errCode === 'transfer/claimed'
                ? isEn
                  ? 'This invoice link was already used.'
                  : 'هذا رابط الفاتورة استُخدم مسبقاً.'
                : isEn
                  ? 'Could not reject the invoice. Check your connection and try again.'
                  : 'تعذّر رفض الفاتورة. تحقق من الاتصال وحاول مرة أخرى.',
            'error'
          );
        }
        return;
      }
      if (warranty.claimCode) {
        try { await claimSharedTransfer(warranty.claimCode, profile.name || (isEn ? 'Consumer' : 'المستهلك'), 'rejected', reason, undefined, { channel: 'banner' }); }
        catch (e) { if ((e as {code?:string})?.code !== 'transfer/claimed' && (e as {code?:string})?.code !== 'transfer/own-code') { /* local decision stands */ } }
      }
      const rejected = rejectIncomingWarranty(warranty, reason);
      setWarranties((prev) => prev.map((w) => (w.id === rejected.id ? rejected : w)));
      setNotificationStates((prev) => ({
        ...prev,
        [`incoming:${warranty.id}`]: { read: true },
      }));
      if (incomingPendingWarranties.length <= 1) {
        setIncomingModalState({ open: false, initialId: null });
      }
      showToast(
        isEn
          ? `Warranty rejected (${reason}) and kept outside active warranties.`
          : `تم رفض الضمان وتسجيل السبب (${reason}) وإبقاؤه خارج الضمانات السارية.`,
        'error'
      );
    },
    [incomingPendingWarranties.length, isEn, showToast, issuedLink, profile.name]
  );

  const handleReturnToMerchant = useCallback(() => {
    if (!lastMerchantSession) return;
    setPortalSession(lastMerchantSession);
    setLastMerchantSession(null);
    showToast(
      isEn
        ? `Returned to Business Portal: ${lastMerchantSession.merchantName || ''}`
        : `تم الرجوع إلى بوابة التاجر: ${lastMerchantSession.merchantName || ''}`
    );
  }, [lastMerchantSession, isEn, showToast]);

  const handleCreateOffer = (offer: Omit<MerchantOffer, 'id' | 'createdAt' | 'status'>) => {
    const uid = portalSession?.accountId;
    const newOffer: MerchantOffer = {
      ...offer,
      id: `offer-${Date.now()}`,
      status: 'active',
      createdAt: getTodayISODate(),
      merchantUid: uid,
    };
    setOffers((prev) => [newOffer, ...prev]);
    if (!uid) {
      showToast(isEn ? 'Offer saved on this device only — sign in to publish it to customers' : 'حُفظ العرض على جهازك فقط — سجّل دخولك لنشره للعملاء', 'error');
      return;
    }
    void publishOffer(uid, newOffer)
      .then(() => showToast(isEn ? 'Offer published — customers see it when they open the app or refresh' : 'تم نشر العرض — يظهر للعملاء عند فتحهم التطبيق أو التحديث'))
      .catch(() => showToast(isEn ? 'Offer saved on this device but publishing to customers failed — press Refresh in the business portal to retry' : 'حُفظ العرض على جهازك لكن نشرُه للعملاء فشل — اضغط «تحديث» في بوابة المنشأة لإعادة المحاولة', 'error'));
  };

  const handleToggleOfferStatus = (offerId: string) => {
    const uid = portalSession?.accountId;
    let updated: MerchantOffer | undefined;
    setOffers((prev) =>
      prev.map((o) => {
        if (o.id !== offerId) return o;
        updated = { ...o, status: o.status === 'active' ? 'paused' : 'active', merchantUid: uid ?? o.merchantUid };
        return updated;
      })
    );
    showToast(isEn ? 'Offer status updated' : 'تم تحديث حالة العرض');
    if (uid && updated) {
      void publishOffer(uid, updated).catch(() =>
        showToast(isEn ? 'Status changed on this device only — publishing failed, press Refresh to retry' : 'تغيّرت الحالة على جهازك فقط — فشل النشر، اضغط «تحديث» لإعادة المحاولة', 'error')
      );
    }
  };

  const handleDeleteOffer = (offerId: string) => {
    const uid = portalSession?.accountId;
    const target = offers.find((o) => o.id === offerId);
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
    setRemoteOffers((prev) => prev.filter((o) => o.id !== offerId));
    showToast(isEn ? 'Offer deleted' : 'تم حذف العرض');
    if (uid && target) {
      void deleteOfferCloud(uid, target).catch(() =>
        showToast(isEn ? 'Deleted on this device only — cloud delete failed' : 'حُذف من جهازك فقط — فشل الحذف من السحابة', 'error')
      );
    }
  };

  const handleAddBranch = (branch: Omit<MerchantBranch, 'id' | 'merchantName'>) => {
    const merchantName =
      portalSession?.merchantName || '';
    const created: MerchantBranch = {
      ...branch,
      id: `br-${Date.now()}`,
      merchantName,
    };
    setBranches((prev) =>
      created.isMain
        ? [created, ...prev.map((b) => ({ ...b, isMain: false }))]
        : [...prev, created]
    );
    showToast(isEn ? `Branch added: ${created.name}` : `تمت إضافة فرع: ${created.name}`);
  };

  const handleDeleteBranch = (branchId: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== branchId));
    showToast(isEn ? 'Branch deleted' : 'تم حذف الفرع');
  };

  const handleSetMainBranch = (branchId: string) => {
    setBranches((prev) => prev.map((b) => ({ ...b, isMain: b.id === branchId })));
    showToast(isEn ? 'Main branch updated' : 'تم تعيين الفرع الرئيسي');
  };

  const activeOffersForConsumerCount = useMemo(
    () => consumerOffers.filter((o) => isOfferVisibleTo(o, portalSession?.phone, todayISO)).length,
    [consumerOffers, todayISO, portalSession?.phone]
  );

  const linkedMerchantWarrantiesCount = useMemo(() => {
    if (!portalSession || portalSession.isGuest || !portalSession.phone) return 0;
    const normPhone = normalizePhoneNumber(portalSession.phone);
    return warranties.filter(
      (w) =>
        w.issuedByMerchant &&
        w.consumerAcceptanceStatus !== 'rejected' &&
        normalizePhoneNumber(w.consumerPhone) === normPhone
    ).length;
  }, [portalSession, warranties]);

  const renderAppContent = () => {
    if (publicVerifyToken) return <PublicVerifyView token={publicVerifyToken} />;
    if (!portalSession || showFullAuth) {
      return (
        <AuthPortalScreen
          defaultRole={portalAuthInitialRole}
          defaultPhone={profile.phone}
          defaultName={profile.name}
          defaultEmail={profile.email}
          warrantiesCount={warranties.length}
          onAuthenticated={handlePortalLogin}
          onContinueAsGuest={handleContinueAsGuest}
        />
      );
    }

    if (portalSession.role === 'merchant') {
      return (
        <div dir={dir} className="grid min-h-screen place-items-center bg-[#f4f7f5] px-4 text-[#0f2e20]">
          <div className="w-full max-w-[440px] rounded-[24px] border border-[#dcebe2] bg-white p-6 text-center shadow-[0_14px_40px_rgba(15,76,44,0.08)]">
            <p className="text-[15px] font-bold leading-relaxed text-[#0f4c2c]">
              هذا التطبيق مخصص لحسابات الأفراد (المستهلكين) فقط. للدخول إلى حساب منشأتك، يرجى استخدام بوابة ضماني الذكي للمنشآت
            </p>
            <a href="https://smart-dhamani.github.io/smart-dhamani-merchant/" className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1b6b3e] px-4 text-[14px] font-bold text-white hover:bg-[#155a34]">
              بوابة ضماني الذكي للمنشآت
            </a>
            <button type="button" onClick={handleLogoutPortal} className="mt-2.5 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#f2d0d0] bg-[#fffafa] px-4 text-[14px] font-bold text-[#9c2a2a]">
              تسجيل الخروج
            </button>
          </div>
        </div>
      );
    }
    if (false as boolean) {
      return (
        <>
          <MerchantPortalView
            session={portalSession as PortalSession}
            warranties={warranties}
            claims={claims}
            offers={offers}
            branches={branches}
            settings={merchantSettings}
            securityAlerts={securityAlerts}
            onSaveIssuedWarranty={handleSaveIssuedWarranty}
            onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
            onLogSecurityAlert={handleLogSecurityAlert}
            onDeleteWarranty={(w) =>
              setConfirmAction({ kind: 'delete_warranty', id: w.id, label: w.product })
            }
            onUpdateClaimStatus={handleUpdateClaimStatus}
            onCreateOffer={handleCreateOffer}
            onToggleOfferStatus={handleToggleOfferStatus}
            onDeleteOffer={handleDeleteOffer}
            onOfferRedeemed={(offerId, redemptionCount) => {
              setOffers((prev) =>
                prev.map((o) => (o.id === offerId ? { ...o, redemptionCount } : o))
              );
              setRemoteOffers((prev) =>
                prev.map((o) => (o.id === offerId ? { ...o, redemptionCount } : o))
              );
            }}
            onAddBranch={handleAddBranch}
            onDeleteBranch={handleDeleteBranch}
            onSetMainBranch={handleSetMainBranch}
            onUpdateSession={(next) => {
              portalSessionRef.current = next;
              setPortalSession(next);
            }}
            onRefresh={() => void handleMerchantRefresh()}
            refreshing={merchantRefreshing}
            onUpdateSettings={(next) => {
              setMerchantSettings(next);
              const latestSession = portalSessionRef.current || portalSession;
              if (latestSession?.accountId) void saveUserProfile(latestSession, { vatNumber: next.vatNumber, city: next.city, address: next.address, contactPhone: next.supportPhone }).catch(() => undefined);
            }}
            onSwitchToConsumer={(phone, targetView = 'warranties') => {
              const targetPhone = phone || profile.phone;
              const synced = syncPendingWarrantiesForConsumer({
                consumerPhone: targetPhone,
                warranties,
              });
              if (synced.newlyDeliveredCount > 0) {
                setWarranties(synced.updated);
              }
              const targetNorm = normalizePhoneNumber(targetPhone);
              const pendingForConsumer = synced.updated.filter(
                (w) =>
                  isWarrantyPendingAcceptance(w) &&
                  (!targetNorm || normalizePhoneNumber(w.consumerPhone) === targetNorm)
              );
              setLastMerchantSession(portalSession);
              setPortalSession({
                role: 'consumer',
                fullName: profile.name,
                phone: targetPhone,
                isGuest: false,
                rememberMe: true,
                loggedInAt: new Date().toISOString(),
              });
              setActiveView(pendingForConsumer.length > 0 && targetView !== 'offers' ? 'dashboard' : targetView);
              if (pendingForConsumer.length > 0 && targetView !== 'offers') {
                setIncomingModalState({ open: true, initialId: pendingForConsumer[0].id });
                showToast(
                  isEn
                    ? `New store invoice notification! Review & accept ${pendingForConsumer.length} incoming warranty.`
                    : `وصل إشعار فاتورة جديدة! لديك ${pendingForConsumer.length} ضمان وارد بانتظار المراجعة والقبول.`
                );
              } else {
                showToast(
                  targetView === 'offers'
                    ? isEn
                      ? 'Switched to Consumer Offers preview'
                      : 'تم التبديل لمعاينة عروض المتاجر عند المستهلك'
                    : isEn
                      ? 'Switched to Consumer account'
                      : 'تم التبديل إلى حساب المستهلك'
                );
              }
            }}
            onLogout={handleLogoutPortal}
            onNotify={showToast}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
          {/* DevicePageModal renders in the LIVE consumer return below
              (v117 fix) — it previously lived only in this dead branch,
              so the «صفحة الجهاز» button silently did nothing. */}

      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} onDeleteAccount={handleDeleteAccount} />
          {transferPreview && (
      <IncomingWarrantyModal
        open
        warranties={[transferPreview.warranty]}
        initialWarrantyId={transferPreview.warranty.id}
        warningThresholdDays={threshold}
        accountPhone={portalSession?.phone || profile.phone}
        phoneGate={false}
        declarationKind="peer_to_peer"
        onAccept={handleAcceptTransferPreview}
        onReject={() => {
          // Rejecting a peer preview does not burn the sender's code.
          setTransferPreview(null);
          showToast(lang === 'ar' ? 'لم يُقبل الضمان، وبقي الكود صالحاً عند المرسل.' : 'Warranty not accepted; the code stays valid with the sender.');
        }}
        onClose={() => setTransferPreview(null)}
      />
      )}

      {portalAuthOpen && (
          <PortalAuthModal
            open={portalAuthOpen}
            initialRole={portalAuthInitialRole}
            currentSession={portalSession}
            defaultPhone={profile.phone}
            defaultName={profile.name}
            onClose={() => setPortalAuthOpen(false)}
            onLogin={handlePortalLogin}
            onOpenFullAuth={handleOpenFullAuth}
            onLogout={handleLogoutPortal}
          />
          )}
          <ConfirmModal
            open={Boolean(confirmDialogConfig)}
            title={confirmDialogConfig?.title ?? ''}
            description={confirmDialogConfig?.description ?? ''}
            confirmLabel={confirmDialogConfig?.confirmLabel}
            tone={confirmDialogConfig?.tone}
        requireTypedWord={confirmDialogConfig && 'requireTypedWord' in confirmDialogConfig ? confirmDialogConfig.requireTypedWord : undefined}
            onConfirm={executeConfirmedAction}
            onCancel={() => setConfirmAction(null)}
          />
        </>
      );
    }

    return (
      <div dir={dir} className="min-h-screen bg-[#f4f7f5] text-[#0f2e20]">
        <Sidebar
          activeView={activeView}
          onNavigate={handleNavigate}
          profile={profile}
          openClaimsCount={openClaims.length}
          warrantiesCount={warranties.length}
          activeOffersCount={activeOffersForConsumerCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onOpenPortal={() => handleOpenPortal('merchant')}
          onLogout={handleLogoutPortal}
          portalSession={portalSession}
        />

        <div className="no-print flex min-h-screen flex-col lg:ms-[262px]">
          <div className={activeView === 'dashboard' ? 'hidden lg:block' : undefined}>
          <Topbar
            activeView={activeView}
            isEditing={Boolean(editingWarrantyId)}
            alertsCount={unreadAlertsCount}
            portalSession={portalSession}
            canReturnToMerchant={Boolean(lastMerchantSession)}
            onReturnToMerchant={handleReturnToMerchant}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onGoHome={() => handleNavigate('dashboard')}
            onOpenPortal={() => handleOpenPortal('consumer')}
            syncing={syncState.phase === 'syncing'}
            syncLabel={syncIndicatorLabel(syncState, isEn)}
            onRefresh={() => void handleRefresh()}
          />
          </div>

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-[96px] pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
          {activeView === 'dashboard' && portalSession?.phoneConflict && (
            <div role="alert" className="mb-4 rounded-[20px] border border-amber-300 bg-amber-50 p-4 text-[14px] font-bold leading-relaxed text-amber-900">
              {isEn
                ? 'This number is linked to another account. Sign in with the original email or use a different number. Until then this account cannot receive merchant warranties or targeted offers on this number.'
                : 'هذا الرقم مرتبط بحساب آخر، سجّل دخولك بالإيميل الأصلي أو استخدم رقماً آخر. حتى تغيّر الرقم لن يستقبل هذا الحساب ضمانات المتاجر ولا العروض الموجهة لهذا الرقم.'}
              <button type="button" onClick={() => setActiveView('settings')} className="mt-2 block min-h-[44px] rounded-xl bg-amber-600 px-4 text-white">
                {isEn ? 'Change my number in Settings' : 'غيّر رقمي من الإعدادات'}
              </button>
            </div>
          )}
          {activeView === 'dashboard' && (
            <DashboardView
              stats={stats}
              recentItems={recentItems}
              expiringSoonItems={expiringSoonItems}
              recentClaims={claims}
              warningThresholdDays={threshold}
              onOpenScanner={() => setActiveView('scan')}
              onOpenRights={() => setActiveView('rights')}
              onViewAllWarranties={() => {
                setStatusFilter('all');
                setActiveView('warranties');
              }}
              onFilterByStatus={handleFilterFromDashboard}
              onOpenDetails={(w) => setSelectedWarrantyId(w.id)}
              onStartClaim={handleStartClaim}
              onViewAllClaims={() => setActiveView('claims')}
              onAddNew={handleOpenAddForm}
              portalSession={portalSession}
              linkedMerchantWarrantiesCount={linkedMerchantWarrantiesCount}
              pendingAcceptanceCount={pendingAcceptanceTotal}
              pendingStoreName={incomingPendingWarranties[0]?.store ?? countableInboxEntries[0]?.check?.store ?? countableInboxEntries[0]?.item.store}
              purchaseDetails={purchaseDetails}
              newFromStoreCount={newStoreArrivals.length}
              newFromStoreNames={[...new Set(newStoreArrivals.map((w) => w.store).filter(Boolean))].join('، ')}
              onAcknowledgeStoreArrivals={handleAcknowledgeStoreArrivals}
              onOpenDevicePage={openDevicePage}
              activeOffersCount={activeOffersForConsumerCount}
              canReturnToMerchant={Boolean(lastMerchantSession)}
              onOpenPortal={handleOpenPortal}
              onReviewIncoming={handleReviewIncoming}
              onReturnToMerchant={handleReturnToMerchant}
              onOpenOffers={() => setActiveView('offers')}
              onOpenConsumerQR={() => setConsumerQROpen(true)}
              syncCard={<SyncNowCard syncState={syncState} localOnlyCount={localOnlyCount} localCount={warranties.length + claims.length} onSyncNow={() => void handleSyncNow()} />}
              userName={portalSession?.fullName || profile.name}
              alertsCount={unreadAlertsCount}
              syncing={syncState.phase === 'syncing'}
              syncLabel={syncIndicatorLabel(syncState, isEn)}
              onRefresh={() => void handleRefresh()}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onOpenRedeemTransfer={() => {
                setRedeemInitialCode('');
                setRedeemTransferOpen(true);
              }}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'scan' && (
            <ScanInvoiceView
              existingWarranties={warranties}
              onConfirmSave={handleConfirmScannedWarranty}
              onClaimTransfer={(code) => {
                void handleRedeemTransfer(code, undefined, 'qr');
              }}
              onClaimIssuedWarranty={handleClaimIssuedWarranty}
              onOpenManualCode={() => { setRedeemInitialCode(''); setRedeemTransferOpen(true); }}
              onOpenMinistryReport={handleOpenMinistryReport}
              onLogSecurityAlert={handleLogSecurityAlert}
              onSwitchToManual={handleOpenAddForm}
              onOpenExistingWarranty={(w) => { setActiveView('warranties'); setSelectedWarrantyId(w.id); }}
              onNotify={showToast}
            />
          )}

          {activeView === 'warranties' && (
            <WarrantiesView
              items={filteredWarrantyItems}
              counts={{
                all: stats.total,
                active: stats.active,
                warning: stats.warning,
                expired: stats.expired,
                transferred: stats.transferred,
              }}
              query={searchQuery}
              statusFilter={statusFilter}
              categoryFilter={categoryFilter}
              sortBy={sortBy}
              viewMode={viewMode}
              onQueryChange={setSearchQuery}
              onStatusFilterChange={setStatusFilter}
              onCategoryFilterChange={setCategoryFilter}
              onSortChange={setSortBy}
              onViewModeChange={setViewMode}
              onResetFilters={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
              onExportCSV={handleExportCSV}
              onOpenRedeemTransfer={() => {
                setRedeemInitialCode('');
                setRedeemTransferOpen(true);
              }}
              onOpenDetails={(w) => setSelectedWarrantyId(w.id)}
              onEdit={handleEditWarranty}
              onStartClaim={handleStartClaim}
              onStartTransfer={handleOpenTransferModal}
              onAddNew={handleOpenAddForm}
              pendingAcceptanceCount={pendingAcceptanceTotal}
              rejectedCount={rejectedWarrantiesCount}
              showRejected={showRejectedWarranties}
              onToggleRejected={() => setShowRejectedWarranties((v) => !v)}
              onReviewIncoming={handleReviewIncoming}
              onOpenDevicePage={openDevicePage}
            />
          )}

          {activeView === 'add' && (
            <WarrantyFormView
              initialValues={formInitialValues}
              isEditing={Boolean(editingWarrantyId)}
              locked={Boolean(
                editingWarrantyId &&
                  warranties.find((w) => w.id === editingWarrantyId && isWarrantyLocked(w))
              )}
              editingWarrantyId={editingWarrantyId ?? undefined}
              existingWarranties={warranties}
              onLogSecurityAlert={handleLogSecurityAlert}
              onSubmit={handleSaveWarrantyForm}
              onCancel={() => {
                setEditingWarrantyId(null);
                setActiveView('warranties');
              }}
            />
          )}

          {activeView === 'claims' && (
            <ClaimsView
              claims={claims}
              onCreateNewClaim={() => handleStartClaim()}
              onUpdateClaimStatus={handleUpdateClaimStatus}
              onShareOrPrintClaim={(claim) => void handleShareOrPrintClaim(claim)}
              onCopyComplaintForClaim={(claim) => void handleCopyComplaintForClaim(claim)}
              onRequestDeleteClaim={(claim) =>
                setConfirmAction({
                  kind: 'delete_claim',
                  id: claim.id,
                  label: claim.refNumber,
                })
              }
            />
          )}

          {activeView === 'offers' && (
            <OffersView
              offers={consumerOffers}
              consumerPhone={portalSession.phone}
              consumerId={portalSession.accountId}
              redemptions={offerRedemptions}
              onRedemptionFound={(redemption) =>
                setOfferRedemptions((prev) => ({
                  ...prev,
                  [redemption.offerId]: redemption,
                }))
              }
              onNotify={showToast}
            />
          )}

          {activeView === 'rights' && (
            <ConsumerRightsView
              warranties={visibleWarranties}
              profile={profile}
              onOpenMinistryReport={handleOpenMinistryReport}
              onNotify={showToast}
            />
          )}

          {activeView === 'promo' && (
            <PromoVideoView onOpenScanner={() => setActiveView('scan')} />
          )}

          {activeView === 'settings' && (
            <SettingsView
              profile={profile}
              warrantiesCount={warranties.length}
              claimsCount={claims.length}
              onSaveProfile={(next) => {
                setProfile(next);
                if (portalSession?.accountId) {
                  const session = {
                    ...portalSession,
                    fullName: next.name,
                    phone: next.phone,
                    email: next.email,
                    city: next.city,
                  };
                  setPortalSession(session);
                  void saveUserProfile(session).then(({ phoneConflict }) => {
                    setPortalSession({ ...session, phoneConflict });
                    if (phoneConflict) {
                      showToast(isEn ? 'This number is linked to another account. Sign in with the original email or use a different number.' : 'هذا الرقم مرتبط بحساب آخر، سجّل دخولك بالإيميل الأصلي أو استخدم رقماً آخر');
                    }
                  }).catch(() => undefined);
                }
                showToast(isEn ? 'Settings saved successfully' : 'تم حفظ الإعدادات بنجاح');
              }}
              onExportJSON={() => void handleExportJSON()}
              onExportCSV={handleExportCSV}
              onImportJSON={handleImportJSON}
              onRequestClearAllData={() => setConfirmAction({ kind: 'clear_all' })}
              onOpenConsumerQR={() => setConsumerQROpen(true)}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              syncCard={<SyncNowCard syncState={syncState} localOnlyCount={localOnlyCount} localCount={warranties.length + claims.length} onSyncNow={() => void handleSyncNow()} />}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <BottomNav
        activeView={activeView}
        openClaimsCount={openClaims.length}
        onNavigate={handleNavigate}
      />

      {/* Modals */}
      {selectedItem && (
      <WarrantyDetailModal
        warranty={selectedItem ? withMerchantMaintenance(selectedItem.warranty, merchantMaintenance, claims) : null}
        status={selectedItem?.status ?? null}
        onClose={() => setSelectedWarrantyId(null)}
        onEdit={handleEditWarranty}
        onRequestDelete={(w) =>
          setConfirmAction({ kind: 'delete_warranty', id: w.id, label: w.product })
        }
        onStartClaim={handleStartClaim}
        onOpenMinistryReport={handleOpenMinistryReport}
        onOpenTransfer={handleOpenTransferModal}
        onAddServiceRecord={handleAddServiceRecord}
        onDeleteServiceRecord={handleDeleteServiceRecord}
        onShareOrPrint={(warranty, status, receipt) =>
          void handleShareOrPrintWarranty(warranty, status, receipt)
        }
        onSharePublicVerification={(warranty, status) => void handleSharePublicVerification(warranty, status)}
        onRequestStoreConfirmation={handleRequestStoreConfirmation}
      />
      )}

      {/* Unified device page (v115) — v117: rendered HERE in the live
          return. In v115/v116 this block existed only inside the dead
          `if (false as boolean)` branch above, so «صفحة الجهاز» never
          opened from any view. The boundary guarantees a visible
          message instead of silence if rendering ever fails. */}
      {devicePageItem && (
        <DevicePageBoundary
          key={devicePageItem.warranty.id}
          onClose={() => setDevicePageId(null)}
        >
          <DevicePageModal
            warranty={withMerchantMaintenance(devicePageItem.warranty, merchantMaintenance, claims)}
            status={devicePageItem.status}
            claims={claims}
            offers={consumerOffers}
            onClose={() => setDevicePageId(null)}
            onStartClaim={(w) => {
              setDevicePageId(null);
              handleStartClaim(w);
            }}
            onOpenTransfer={(w) => {
              setDevicePageId(null);
              handleOpenTransferModal(w);
            }}
            onOpenOffers={() => {
              setDevicePageId(null);
              setActiveView('offers');
            }}
            onOpenDetails={(w) => {
              setDevicePageId(null);
              setSelectedWarrantyId(w.id);
            }}
            onChangeProductImage={(w, entry) => handleSetProductImage(w.id, entry)}
          />
        </DevicePageBoundary>
      )}

      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} onDeleteAccount={handleDeleteAccount} />

      {ministryReportContext && (
      <MinistryReportModal
        isOpen={Boolean(ministryReportContext)}
        context={ministryReportContext}
        customerName={profile.name}
        customerPhone={profile.phone}
        onClose={() => setMinistryReportContext(null)}
        onCopied={() => showToast(t.ministry.copiedReport)}
      />
      )}

      {transferModalWarrantyId && (
      <GenerateTransferModal
        isOpen={Boolean(transferModalWarrantyId)}
        warranty={
          warranties.find(
            (w) => w.id === (transferModalRecord?.warrantyId ?? transferSelectedId ?? transferModalWarrantyId)
          ) ?? null
        }
        transferRecord={transferModalRecord}
        siblings={transferSiblings}
        selectedWarrantyId={transferSelectedId}
        onSelectProduct={(item) => {
          setTransferSelectedId(item.id);
          setTransferModalWarrantyId(item.id);
        }}
        onConfirmSelection={handleConfirmTransferSelection}
        onCancelTransfer={(w) => void handleCancelTransfer(w)}
        onRegenerate={handleRegenerateTransfer}
        onClose={() => {
          setTransferModalWarrantyId(null);
          setTransferModalRecord(null);
          setTransferSiblings([]);
          setTransferSelectedId(null);
        }}
        onCopied={() => showToast(t.transfer.codeCopied)}
      />
      )}

      {redeemTransferOpen && (
      <RedeemTransferModal
        isOpen={redeemTransferOpen}
        initialCode={redeemInitialCode}
        onClaim={handleRedeemTransfer}
        onClose={() => {
          setRedeemTransferOpen(false);
          setRedeemInitialCode('');
        }}
      />
      )}

      {claimModalState.open && (
      <ClaimFormModal
        open={claimModalState.open}
        warranties={visibleWarranties}
        initialWarrantyId={claimModalState.warrantyId}
        defaultPhone={profile.phone}
        onClose={() => setClaimModalState({ open: false })}
        onSubmit={handleCreateClaim}
      />
      )}

      {notificationsOpen && (
      <NotificationsModal
        open={notificationsOpen}
        items={notificationItems}
        onClose={() => setNotificationsOpen(false)}
        onSelectWarranty={(warrantyId) => setSelectedWarrantyId(warrantyId)}
        onStartClaimForWarranty={(warrantyId) => {
          const target = warranties.find((w) => w.id === warrantyId);
          handleStartClaim(target);
        }}
        onOpenClaims={() => setActiveView('claims')}
        onOpenOffers={() => setActiveView('offers')}
        onReviewIncoming={(warrantyId) =>
          setIncomingModalState({
            open: true,
            initialId: warrantyId ?? incomingPendingWarranties[0]?.id ?? null,
          })
        }
        onSnooze={handleSnoozeNotification}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />
      )}

      <ConfirmModal
        open={Boolean(confirmDialogConfig)}
        title={confirmDialogConfig?.title ?? ''}
        description={confirmDialogConfig?.description ?? ''}
        confirmLabel={confirmDialogConfig?.confirmLabel}
        tone={confirmDialogConfig?.tone}
        requireTypedWord={confirmDialogConfig && 'requireTypedWord' in confirmDialogConfig ? confirmDialogConfig.requireTypedWord : undefined}
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmAction(null)}
      />

      {consumerQROpen && (
      <ConsumerQRModal
        isOpen={consumerQROpen}
        fullName={portalSession?.fullName || profile.name}
        phone={portalSession?.phone || profile.phone}
        accountId={portalSession?.accountId}
        onSavePhone={(phone) => {
          setProfile((prev) => ({ ...prev, phone }));
          if (portalSession?.accountId) {
            const session = { ...portalSession, phone };
            setPortalSession(session);
            void saveUserProfile(session).then(({ phoneConflict }) => {
              setPortalSession({ ...session, phoneConflict });
              if (phoneConflict) {
                showToast(isEn ? 'This number is linked to another account. Sign in with the original email or use a different number.' : 'هذا الرقم مرتبط بحساب آخر، سجّل دخولك بالإيميل الأصلي أو استخدم رقماً آخر');
              }
            }).catch(() => undefined);
          }
        }}
        onClose={() => setConsumerQROpen(false)}
        onNotify={(msg: string) => showToast(msg)}
      />
      )}

      {expiredLinkPage && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/60 p-4">
          <div className="w-full max-w-[420px] rounded-[24px] border border-[#dcebe2] bg-white p-6 text-center shadow-2xl">
            <h2 className="text-[17px] font-extrabold text-[#0f4c2c]">{isEn ? 'Link expired' : 'انتهت صلاحية الرابط'}</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#5d786a]">{isEn ? 'This warranty link was valid for 24 hours and has expired. Ask the store to resend a new link.' : 'هذا رابط الضمان كان صالحاً لمدة 24 ساعة وانتهت صلاحيته. اطلب من التاجر إعادة إرسال رابط جديد.'}</p>
            <button type="button" onClick={() => setExpiredLinkPage(false)} className="mt-4 min-h-[48px] w-full rounded-xl bg-[#1b6b3e] text-[14px] font-extrabold text-white">{isEn ? 'Close' : 'إغلاق'}</button>
          </div>
        </div>
      )}

      {transferPreview && (
      <IncomingWarrantyModal
        open
        warranties={[transferPreview.warranty]}
        initialWarrantyId={transferPreview.warranty.id}
        warningThresholdDays={threshold}
        accountPhone={portalSession?.phone || profile.phone}
        phoneGate={false}
        declarationKind="peer_to_peer"
        onAccept={handleAcceptTransferPreview}
        onReject={() => {
          // Rejecting a peer preview does not burn the sender's code.
          setTransferPreview(null);
          showToast(lang === 'ar' ? 'لم يُقبل الضمان، وبقي الكود صالحاً عند المرسل.' : 'Warranty not accepted; the code stays valid with the sender.');
        }}
        onClose={() => setTransferPreview(null)}
      />
      )}

      {pendingListOpen && (
      <PendingAcceptanceModal
        open
        entries={pendingListEntries}
        onReview={handleReviewPendingEntry}
        onDismiss={handleDismissPendingEntry}
        onClose={() => setPendingListOpen(false)}
      />
      )}

      {incomingModalState.open && (
      <IncomingWarrantyModal
        open={incomingModalState.open}
        warranties={
          issuedLink
            ? [issuedLink.warranty]
            : selectIncomingPendingWarranties(visibleWarranties, incomingModalState.initialId)
        }
        initialWarrantyId={incomingModalState.initialId}
        warningThresholdDays={threshold}
        canReturnToMerchant={Boolean(lastMerchantSession)}
        accountPhone={portalSession?.phone || profile.phone}
        onAccept={handleAcceptIncomingWarranty}
        onReject={handleRejectIncomingWarranty}
        onReturnToMerchant={handleReturnToMerchant}
        onClose={() => { setIssuedLink(null); setIncomingModalState({ open: false, initialId: null }); }}
      />
      )}

      {portalAuthOpen && (
      <PortalAuthModal
        open={portalAuthOpen}
        initialRole={portalAuthInitialRole}
        currentSession={portalSession}
        defaultPhone={profile.phone}
        defaultName={profile.name}
        onClose={() => setPortalAuthOpen(false)}
        onLogin={handlePortalLogin}
        onOpenFullAuth={handleOpenFullAuth}
        onLogout={handleLogoutPortal}
      />
      )}

      {/* Print-only official document */}
      {printPayload && <PrintSheet payload={printPayload} profile={profile} />}
    </div>
    );
  };

  return (
    <>
      <OfflineBanner
        isEn={isEn}
        localOnlyCount={localOnlyCount}
        canSync={Boolean(portalSession?.accountId)}
        syncing={syncState.phase === 'syncing'}
        onSyncNow={() => void handleSyncNow()}
      />
      <SplashScreen />
      <Suspense fallback={<ViewLoading />}>{renderAppContent()}</Suspense>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print animate-toast-in fixed right-4 bottom-[88px] left-4 z-[80] mx-auto flex max-w-[380px] items-center gap-2.5 rounded-xl px-4 py-3 text-[13px] font-medium text-white shadow-lg sm:right-auto sm:left-5 sm:mx-0 lg:bottom-5 ${
            toast.tone === 'error' ? 'bg-[#a93b3b]' : 'bg-[#0f4c2c]'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#fca5a5]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6ee7a8]" />
          )}
          <span className="min-w-0 break-words leading-relaxed">{toast.message}</span>
        </div>
      )}
    </>
  );
}
