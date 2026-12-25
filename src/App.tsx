import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type {
  Claim,
  ClaimStatusKey,
  ClaimTypeKey,
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  NavView,
  NotificationItem,
  NotificationState,
  PortalRole,
  PortalSession,
  ReceiptAttachment,
  UserProfile,
  ViewMode,
  Warranty,
  WarrantyCategory,
  WarrantyFormValues,
  WarrantySortKey,
  WarrantyStatusInfo,
  WarrantyStatusKey,
} from './types/warranty';
import {
  buildWarrantiesCSV,
  computeDashboardStats,
  filterAndSortWarranties,
  formatArabicDate,
  formatRemainingText,
  generateClaimRef,
  getReturnWindowStatus,
  getTodayISODate,
  getTomorrowISODate,
  getWarrantyStatus,
} from './utils/warrantyLogic';
import {
  clearAllStoredKeys,
  createBackupPayload,
  loadAlertedMap,
  loadClaims,
  loadMerchantBranches,
  loadMerchantOffers,
  loadMerchantSettings,
  loadNotificationStates,
  loadPortalSession,
  loadProfile,
  loadWarranties,
  parseBackupPayload,
  saveAlertedMap,
  saveClaims,
  saveMerchantBranches,
  saveMerchantOffers,
  saveMerchantSettings,
  saveNotificationStates,
  savePortalSession,
  saveProfile,
  saveWarranties,
  triggerFileDownload,
} from './utils/storage';
import {
  clearAllReceiptsFromDB,
  deleteReceiptFromDB,
  getReceiptFromDB,
  saveReceiptToDB,
} from './utils/receiptDb';
import { createSeedClaims, createSeedWarranties, DEFAULT_PROFILE } from './utils/seedData';
import {
  generateMinistryComplaintText,
  type ExtractedWarrantyDraft,
} from './utils/zatcaDecoder';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { DashboardView } from './components/DashboardView';
import { ScanInvoiceView } from './components/ScanInvoiceView';
import { WarrantiesView } from './components/WarrantiesView';
import { WarrantyFormView } from './components/WarrantyFormView';
import { ClaimsView } from './components/ClaimsView';
import { OffersView } from './components/OffersView';
import { ConsumerRightsView } from './components/ConsumerRightsView';
import { SettingsView } from './components/SettingsView';
import { WarrantyDetailModal } from './components/WarrantyDetailModal';
import { ClaimFormModal } from './components/ClaimFormModal';
import { NotificationsModal } from './components/NotificationsModal';
import { ConfirmModal } from './components/ConfirmModal';
import { PrintSheet, type PrintPayload } from './components/PrintSheet';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';
import { AuthPortalScreen } from './components/AuthPortalScreen';
import { PortalAuthModal } from './components/PortalAuthModal';
import { MerchantPortalView } from './components/MerchantPortalView';

function emptyFormValues(): WarrantyFormValues {
  return {
    product: '',
    brand: '',
    store: '',
    branch: '',
    invoice: '',
    serialNumber: '',
    storePhone: '',
    purchase: getTodayISODate(),
    months: '12',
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
    serialNumber: w.serialNumber ?? '',
    storePhone: w.storePhone ?? '',
    purchase: w.purchase,
    months: String(w.months),
    price: w.price,
    category: w.category,
    notes: w.notes,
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
  | { kind: 'reset_demo' }
  | { kind: 'clear_all' };

export default function App() {
  const [warranties, setWarranties] = useState<Warranty[]>(() => loadWarranties());
  const [claims, setClaims] = useState<Claim[]>(() => loadClaims());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [notificationStates, setNotificationStates] = useState<
    Record<string, NotificationState>
  >(() => loadNotificationStates());

  const [portalSession, setPortalSession] = useState<PortalSession | null>(() =>
    loadPortalSession()
  );
  const [offers, setOffers] = useState<MerchantOffer[]>(() => loadMerchantOffers());
  const [branches, setBranches] = useState<MerchantBranch[]>(() => loadMerchantBranches());
  const [merchantSettings, setMerchantSettings] = useState<MerchantSettings>(() =>
    loadMerchantSettings()
  );
  const [portalAuthOpen, setPortalAuthOpen] = useState(false);
  const [portalAuthInitialRole, setPortalAuthInitialRole] = useState<PortalRole>('merchant');
  const [showFullAuth, setShowFullAuth] = useState(false);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Warranties view filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WarrantyStatusKey | 'all'>('all');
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
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  // Print sheet
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const autoAlertRanRef = useRef(false);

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
      showToast('تعذر حفظ البيانات في مساحة المتصفح (قد تكون المساحة ممتلئة).', 'error');
    }
  }, [warranties, showToast]);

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

  useEffect(() => {
    saveMerchantOffers(offers);
  }, [offers]);

  useEffect(() => {
    saveMerchantBranches(branches);
  }, [branches]);

  useEffect(() => {
    saveMerchantSettings(merchantSettings);
  }, [merchantSettings]);

  const threshold = profile.warningThresholdDays;
  const todayISO = getTodayISODate();

  const stats = useMemo(
    () => computeDashboardStats(warranties, threshold),
    [warranties, threshold]
  );

  const warrantiesWithStatus = useMemo(
    () =>
      warranties.map((warranty) => ({
        warranty,
        status: getWarrantyStatus(warranty, threshold),
      })),
    [warranties, threshold]
  );

  const recentItems = useMemo(
    () =>
      [...warrantiesWithStatus]
        .sort((a, b) => b.warranty.purchase.localeCompare(a.warranty.purchase))
        .slice(0, 3),
    [warrantiesWithStatus]
  );

  const expiringSoonItems = useMemo(
    () =>
      warrantiesWithStatus
        .filter((item) => item.status.key === 'warning')
        .sort((a, b) => a.status.remainDays - b.status.remainDays),
    [warrantiesWithStatus]
  );

  const openClaims = useMemo(
    () => claims.filter((c) => c.status === 'under_review'),
    [claims]
  );

  const notificationItems = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    for (const { warranty, status } of warrantiesWithStatus) {
      const returnInfo = getReturnWindowStatus(warranty);
      if (returnInfo.active) {
        const id = `ret:${warranty.id}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'return_window',
          title: `مهلة الاستبدال والاسترجاع: ${warranty.product}`,
          subtitle:
            returnInfo.remainDays === 0
              ? 'اليوم هو آخر يوم في مهلة 7 أيام للاستبدال أو الاسترجاع.'
              : `متبقي ${returnInfo.remainDays} ${returnInfo.remainDays === 1 ? 'يوم' : 'أيام'} في مهلة الـ 7 أيام لدى ${warranty.store}.`,
          warrantyId: warranty.id,
          isRead: Boolean(st.read),
          isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
        });
      }

      if (status.key === 'warning') {
        const id = `warn:${warranty.id}`;
        const st = notificationStates[id] ?? {};
        items.push({
          id,
          kind: 'warning',
          title: `ينتهي قريباً: ${warranty.product}`,
          subtitle: `${formatRemainingText(status)} — ${warranty.store}`,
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
          title: `ضمان منتهي: ${warranty.product}`,
          subtitle: `${formatRemainingText(status)} — ${warranty.store}`,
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
        title: `مطالبة قيد المراجعة: ${claim.warrantyProduct}`,
        subtitle: `${claim.refNumber} — ${claim.store}`,
        warrantyId: claim.warrantyId,
        claimId: claim.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    for (const offer of offers) {
      if (offer.status !== 'active' || (offer.validUntil && offer.validUntil < todayISO)) continue;
      if (
        offer.targetAudience === 'specific_phone' &&
        (!portalSession?.phone ||
          offer.targetPhone?.replace(/\s+/g, '') !== portalSession.phone.replace(/\s+/g, ''))
      ) {
        continue;
      }
      const id = `offer:${offer.id}`;
      const st = notificationStates[id] ?? {};
      items.push({
        id,
        kind: 'offer',
        title: `عرض من ${offer.merchantName}: ${offer.title}`,
        subtitle: `كود الخصم: ${offer.promoCode} — ساري حتى ${formatArabicDate(offer.validUntil)}`,
        offerId: offer.id,
        isRead: Boolean(st.read),
        isSnoozed: Boolean(st.snoozedUntil && st.snoozedUntil > todayISO),
      });
    }

    return items;
  }, [warrantiesWithStatus, openClaims, offers, notificationStates, todayISO, portalSession?.phone]);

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
        (item.kind === 'warning' || item.kind === 'return_window') &&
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
        : `لديك ${pendingUrgent.length} تذكيرات لضمانات تقترب من الانتهاء أو مهلة الاستبدال`;

    showToast(summary, 'success');

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('ضماني الذكي — تذكير بالضمان', {
          body: summary,
          dir: 'rtl',
          lang: 'ar',
        });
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
  ]);

  const filteredWarrantyItems = useMemo(() => {
    const filtered = filterAndSortWarranties(warranties, {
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
  }, [warranties, searchQuery, statusFilter, categoryFilter, sortBy, threshold]);

  const selectedItem = useMemo(
    () => warrantiesWithStatus.find((i) => i.warranty.id === selectedWarrantyId) ?? null,
    [warrantiesWithStatus, selectedWarrantyId]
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
        showToast('تم نسخ نص شكوى وزارة التجارة (1900) بنجاح');
      } catch {
        showToast('تعذر النسخ التلقائي — يمكنك نسخه من صفحة «اعرف حقك».', 'error');
      }
    },
    [profile.name, profile.phone, showToast]
  );

  const handleShareOrPrintWarranty = useCallback(
    async (
      warranty: Warranty,
      status: WarrantyStatusInfo,
      receipt: ReceiptAttachment | null
    ) => {
      const summary = [
        `بطاقة ضمان — ضماني الذكي | Smart Dhamani`,
        `المنتج: ${warranty.product} (${warranty.brand})`,
        `المتجر: ${warranty.branch ? `${warranty.store} - ${warranty.branch}` : warranty.store}`,
        `رقم الفاتورة: ${warranty.invoice || '—'}`,
        `تاريخ الشراء: ${formatArabicDate(warranty.purchase)}`,
        `انتهاء الضمان: ${formatArabicDate(status.endDate)} (${status.label})`,
      ].join('\n');

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: `ضمان ${warranty.product}`, text: summary });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }
      triggerPrint({ kind: 'warranty', warranty, status, receipt });
    },
    [triggerPrint]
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
        showToast('تم نسخ نص شكوى وزارة التجارة (1900) بنجاح');
      } catch {
        showToast('تعذر النسخ التلقائي إلى الحافظة.', 'error');
      }
    },
    [warranties, profile.name, profile.phone, showToast]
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
    returnReminderEnabled: boolean;
    receipt?: ReceiptAttachment;
  }) => {
    const newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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

    const cleanedPrice = payload.draft.price.trim()
      ? String(Number.parseFloat(payload.draft.price))
      : '';

    const newWarranty: Warranty = {
      id: newId,
      product: payload.draft.product.trim(),
      brand: payload.draft.brand.trim() || 'غير محدد',
      store: payload.draft.store.trim(),
      branch: payload.draft.branch.trim() || undefined,
      invoice: payload.draft.invoice.trim(),
      serialNumber: payload.draft.serialNumber.trim() || undefined,
      purchase: payload.draft.purchase.trim() || getTodayISODate(),
      months: Math.max(1, Number(payload.draft.months) || 24),
      price: cleanedPrice,
      category: payload.draft.category,
      notes: payload.draft.source === 'zatca_qr' ? 'تمت الإضافة عبر مسح رمز ZATCA الإلكتروني' : '',
      receiptMeta,
      returnReminderEnabled: payload.returnReminderEnabled,
      verifiedStore: payload.draft.verifiedStore,
      createdAt: getTodayISODate(),
    };

    setWarranties((prev) => [newWarranty, ...prev]);
    setActiveView('warranties');
    showToast('تم حفظ الضمان تلقائياً بنجاح');
  };

  const handleSaveWarrantyForm = (values: WarrantyFormValues) => {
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
                serialNumber: values.serialNumber.trim() || undefined,
                storePhone: values.storePhone.trim() || undefined,
                purchase: values.purchase.trim(),
                months: Number(values.months),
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
      showToast('تم تحديث بيانات الضمان بنجاح');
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
        serialNumber: values.serialNumber.trim() || undefined,
        storePhone: values.storePhone.trim() || undefined,
        purchase: values.purchase.trim(),
        months: Number(values.months),
        price: cleanedPrice,
        category: values.category,
        notes: values.notes.trim(),
        returnReminderEnabled: values.returnReminderEnabled,
        receiptMeta,
        createdAt: getTodayISODate(),
      };
      setWarranties((prev) => [newWarranty, ...prev]);
      showToast('تمت إضافة الضمان بنجاح');
    }

    setEditingWarrantyId(null);
    setFormInitialValues(emptyFormValues());
    setActiveView('warranties');
  };

  const handleStartClaim = (warranty?: Warranty) => {
    setSelectedWarrantyId(null);
    setClaimModalState({ open: true, warrantyId: warranty?.id });
  };

  const handleCreateClaim = (payload: {
    warrantyId: string;
    type: ClaimTypeKey;
    contactPhone: string;
    issueDescription: string;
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
      createdAt: today,
      updatedAt: today,
    };

    setClaims((prev) => [newClaim, ...prev]);
    setClaimModalState({ open: false });
    setActiveView('claims');
    showToast(`تم إنشاء المطالبة رقم ${newClaim.refNumber}`);
  };

  const handleUpdateClaimStatus = (claimId: string, status: ClaimStatusKey) => {
    const today = getTodayISODate();
    setClaims((prev) =>
      prev.map((c) => (c.id === claimId ? { ...c, status, updatedAt: today } : c))
    );
    showToast('تم تحديث حالة المطالبة');
  };

  const handleSnoozeNotification = (notificationId: string) => {
    const tomorrow = getTomorrowISODate();
    setNotificationStates((prev) => ({
      ...prev,
      [notificationId]: { ...prev[notificationId], snoozedUntil: tomorrow },
    }));
    showToast('تم تأجيل التنبيه حتى الغد');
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
    showToast('تم تحديد جميع التنبيهات كمقروءة');
  };

  const handleExportCSV = () => {
    const csv = buildWarrantiesCSV(warranties, threshold);
    triggerFileDownload(
      csv,
      `dhamani-warranties-${getTodayISODate()}.csv`,
      'text/csv;charset=utf-8'
    );
    showToast('تم تصدير جدول الضمانات بصيغة CSV');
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
    showToast('تم تصدير النسخة الاحتياطية بنجاح');
  };

  const handleImportJSON = (jsonText: string) => {
    const parsed = parseBackupPayload(jsonText);
    if (!parsed) {
      showToast('ملف النسخة الاحتياطية غير صالح.', 'error');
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
    setWarranties(sanitizedWarranties);
    setClaims(parsed.claims);
    showToast('تم استيراد النسخة الاحتياطية بنجاح');
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;

    if (confirmAction.kind === 'delete_warranty') {
      void deleteReceiptFromDB(confirmAction.id);
      setWarranties((prev) => prev.filter((w) => w.id !== confirmAction.id));
      setSelectedWarrantyId(null);
      showToast('تم حذف الضمان');
    } else if (confirmAction.kind === 'delete_claim') {
      setClaims((prev) => prev.filter((c) => c.id !== confirmAction.id));
      showToast('تم حذف ملف المطالبة');
    } else if (confirmAction.kind === 'reset_demo') {
      void clearAllReceiptsFromDB();
      setProfile(DEFAULT_PROFILE);
      setWarranties(createSeedWarranties());
      setClaims(createSeedClaims());
      setNotificationStates({});
      setStatusFilter('all');
      setCategoryFilter('all');
      setSearchQuery('');
      showToast('تمت استعادة البيانات الافتراضية');
    } else if (confirmAction.kind === 'clear_all') {
      void clearAllReceiptsFromDB();
      clearAllStoredKeys();
      setWarranties([]);
      setClaims([]);
      setNotificationStates({});
      setStatusFilter('all');
      setCategoryFilter('all');
      setSearchQuery('');
      showToast('تم مسح جميع البيانات المحلية');
    }

    setConfirmAction(null);
  };

  const confirmDialogConfig = useMemo(() => {
    if (!confirmAction) return null;
    switch (confirmAction.kind) {
      case 'delete_warranty':
        return {
          title: 'تأكيد حذف الضمان',
          description: `هل أنت متأكد من حذف ضمان «${confirmAction.label}» والفاتورة المرفقة به نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`,
          confirmLabel: 'حذف الضمان',
          tone: 'danger' as const,
        };
      case 'delete_claim':
        return {
          title: 'تأكيد حذف المطالبة',
          description: `هل أنت متأكد من حذف ملف المطالبة رقم ${confirmAction.label}؟ لا يمكن التراجع عن هذا الإجراء.`,
          confirmLabel: 'حذف المطالبة',
          tone: 'danger' as const,
        };
      case 'reset_demo':
        return {
          title: 'استعادة البيانات التجريبية',
          description:
            'سيتم استبدال جميع الضمانات والمطالبات الحالية بالبيانات الافتراضية التجريبية. هل ترغب بالمتابعة؟',
          confirmLabel: 'استعادة البيانات',
          tone: 'primary' as const,
        };
      case 'clear_all':
        return {
          title: 'مسح جميع البيانات نهائياً',
          description:
            'سيؤدي هذا إلى حذف كل الضمانات والمطالبات والمرفقات المحفوظة على هذا الجهاز. يُنصح بتصدير نسخة احتياطية أولاً.',
          confirmLabel: 'مسح الكل',
          tone: 'danger' as const,
        };
    }
  }, [confirmAction]);

  const handleFilterFromDashboard = (status: 'active' | 'warning' | 'expired') => {
    setStatusFilter(status);
    setCategoryFilter('all');
    setSearchQuery('');
    setActiveView('warranties');
  };

  const handleOpenPortal = (initialRole: PortalRole = 'merchant') => {
    setPortalAuthInitialRole(initialRole);
    setPortalAuthOpen(true);
  };

  const handleOpenFullAuth = (role: PortalRole) => {
    setPortalAuthOpen(false);
    setPortalAuthInitialRole(role);
    setShowFullAuth(true);
  };

  const handlePortalLogin = (session: PortalSession) => {
    setPortalSession(session);
    setPortalAuthOpen(false);
    setShowFullAuth(false);

    if (session.role === 'merchant') {
      showToast(`تم الدخول إلى بوابة الشركات: ${session.merchantName}`);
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
        showToast('تم الدخول في وضع التصفح كزائر');
      } else {
        const linkedCount = warranties.filter((w) => w.consumerPhone === session.phone).length;
        showToast(
          linkedCount > 0
            ? `مرحباً ${session.fullName || ''} — لديك ${linkedCount} ضمانات رقمية مرتبطة برقمك`
            : `مرحباً ${session.fullName || ''} — تم تسجيل دخولك كأفراد`
        );
        setActiveView('dashboard');
      }
    }
  };

  const handleLogoutPortal = () => {
    setPortalAuthOpen(false);
    setPortalSession(null);
    setPortalAuthInitialRole('consumer');
    setShowFullAuth(true);
    showToast('تم تسجيل الخروج بنجاح');
  };

  const handleContinueAsGuest = () => {
    handlePortalLogin({
      role: 'consumer',
      fullName: profile.name,
      phone: profile.phone,
      isGuest: true,
      loggedInAt: new Date().toISOString(),
    });
  };

  const handleIssueMerchantWarranty = (payload: {
    consumerPhone: string;
    product: string;
    invoice: string;
    months: number;
    category: WarrantyCategory;
    price: string;
    brand: string;
    serialNumber?: string;
    branch?: string;
    notes?: string;
  }): Warranty => {
    const today = getTodayISODate();
    const merchantName = portalSession?.merchantName || 'متجر النخبة للإلكترونيات';
    const merchantCR = portalSession?.merchantCR || '4031000000';
    const newWarranty: Warranty = {
      id: `W-${Date.now().toString().slice(-5)}`,
      product: payload.product,
      brand: payload.brand || merchantName,
      store: merchantName,
      branch: payload.branch || portalSession?.branch,
      storePhone: merchantSettings.supportPhone || portalSession?.phone,
      invoice: payload.invoice,
      serialNumber: payload.serialNumber,
      purchase: today,
      months: payload.months,
      price: payload.price,
      category: payload.category,
      notes:
        payload.notes ||
        `ضمان رقمي مُصدر عبر بوابة الشركات — العميل: ${payload.consumerPhone}`,
      returnReminderEnabled: merchantSettings.autoReturnWindowDays > 0,
      verifiedStore: true,
      consumerPhone: payload.consumerPhone,
      merchantCR,
      issuedByMerchant: true,
      createdAt: today,
    };
    setWarranties((prev) => [newWarranty, ...prev]);
    showToast(`تم إصدار الضمان (${newWarranty.id}) وحفظه لحساب العميل`);
    return newWarranty;
  };

  const handleCreateOffer = (offer: Omit<MerchantOffer, 'id' | 'createdAt' | 'status'>) => {
    const newOffer: MerchantOffer = {
      ...offer,
      id: `offer-${Date.now()}`,
      status: 'active',
      createdAt: getTodayISODate(),
    };
    setOffers((prev) => [newOffer, ...prev]);
    showToast('تم إرسال ونشر العرض للعملاء بنجاح');
  };

  const handleToggleOfferStatus = (offerId: string) => {
    setOffers((prev) =>
      prev.map((o) =>
        o.id === offerId ? { ...o, status: o.status === 'active' ? 'paused' : 'active' } : o
      )
    );
    showToast('تم تحديث حالة العرض');
  };

  const handleDeleteOffer = (offerId: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
    showToast('تم حذف العرض');
  };

  const handleAddBranch = (branch: Omit<MerchantBranch, 'id' | 'merchantName'>) => {
    const merchantName = portalSession?.merchantName || 'متجر النخبة للإلكترونيات';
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
    showToast(`تمت إضافة فرع: ${created.name}`);
  };

  const handleDeleteBranch = (branchId: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== branchId));
    showToast('تم حذف الفرع');
  };

  const handleSetMainBranch = (branchId: string) => {
    setBranches((prev) => prev.map((b) => ({ ...b, isMain: b.id === branchId })));
    showToast('تم تعيين الفرع الرئيسي');
  };

  const activeOffersForConsumerCount = useMemo(() => {
    return offers.filter((o) => {
      if (o.status !== 'active' || (o.validUntil && o.validUntil < todayISO)) return false;
      if (
        o.targetAudience === 'specific_phone' &&
        (!portalSession?.phone ||
          o.targetPhone?.replace(/\s+/g, '') !== portalSession.phone.replace(/\s+/g, ''))
      ) {
        return false;
      }
      return true;
    }).length;
  }, [offers, todayISO, portalSession?.phone]);

  const linkedMerchantWarrantiesCount = useMemo(() => {
    if (!portalSession || portalSession.isGuest || !portalSession.phone) return 0;
    return warranties.filter(
      (w) => w.issuedByMerchant && w.consumerPhone === portalSession.phone
    ).length;
  }, [portalSession, warranties]);

  const renderAppContent = () => {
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
        <>
          <MerchantPortalView
            session={portalSession}
            warranties={warranties}
            claims={claims}
            offers={offers}
            branches={branches}
            settings={merchantSettings}
            onIssueWarranty={handleIssueMerchantWarranty}
            onDeleteWarranty={(w) =>
              setConfirmAction({ kind: 'delete_warranty', id: w.id, label: w.product })
            }
            onUpdateClaimStatus={handleUpdateClaimStatus}
            onCreateOffer={handleCreateOffer}
            onToggleOfferStatus={handleToggleOfferStatus}
            onDeleteOffer={handleDeleteOffer}
            onAddBranch={handleAddBranch}
            onDeleteBranch={handleDeleteBranch}
            onSetMainBranch={handleSetMainBranch}
            onUpdateSession={(next) => {
              setPortalSession(next);
              showToast('تم تحديث بيانات المنشأة');
            }}
            onUpdateSettings={setMerchantSettings}
            onSwitchToConsumer={(phone, targetView = 'warranties') => {
              setPortalSession({
                role: 'consumer',
                fullName: profile.name,
                phone: phone || profile.phone,
                isGuest: false,
                rememberMe: true,
                loggedInAt: new Date().toISOString(),
              });
              setActiveView(targetView);
              showToast(
                targetView === 'offers'
                  ? 'تم التبديل لمعاينة عروض المتاجر عند المستهلك'
                  : 'تم التبديل إلى حساب المستهلك'
              );
            }}
            onLogout={handleLogoutPortal}
            onNotify={showToast}
          />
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
          <ConfirmModal
            open={Boolean(confirmDialogConfig)}
            title={confirmDialogConfig?.title ?? ''}
            description={confirmDialogConfig?.description ?? ''}
            confirmLabel={confirmDialogConfig?.confirmLabel}
            tone={confirmDialogConfig?.tone}
            onConfirm={executeConfirmedAction}
            onCancel={() => setConfirmAction(null)}
          />
        </>
      );
    }

    return (
      <div className="min-h-screen bg-[#f4faf6] text-[#0f2e20]">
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

        <div className="no-print flex min-h-screen flex-col lg:mr-[262px]">
          <Topbar
            activeView={activeView}
            isEditing={Boolean(editingWarrantyId)}
            alertsCount={unreadAlertsCount}
            portalSession={portalSession}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onGoHome={() => handleNavigate('dashboard')}
            onOpenPortal={() => handleOpenPortal('consumer')}
          />

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-[96px] pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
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
              activeOffersCount={activeOffersForConsumerCount}
              onOpenPortal={handleOpenPortal}
              onOpenOffers={() => setActiveView('offers')}
            />
          )}

          {activeView === 'scan' && (
            <ScanInvoiceView
              onConfirmSave={handleConfirmScannedWarranty}
              onSwitchToManual={handleOpenAddForm}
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
              onOpenDetails={(w) => setSelectedWarrantyId(w.id)}
              onEdit={handleEditWarranty}
              onStartClaim={handleStartClaim}
              onAddNew={handleOpenAddForm}
            />
          )}

          {activeView === 'add' && (
            <WarrantyFormView
              initialValues={formInitialValues}
              isEditing={Boolean(editingWarrantyId)}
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
              offers={offers}
              consumerPhone={portalSession.phone}
              onNotify={showToast}
            />
          )}

          {activeView === 'rights' && (
            <ConsumerRightsView
              warranties={warranties}
              profile={profile}
              onNotify={showToast}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              profile={profile}
              warrantiesCount={warranties.length}
              claimsCount={claims.length}
              onSaveProfile={(next) => {
                setProfile(next);
                showToast('تم حفظ الإعدادات بنجاح');
              }}
              onExportJSON={() => void handleExportJSON()}
              onExportCSV={handleExportCSV}
              onImportJSON={handleImportJSON}
              onRequestResetDemoData={() => setConfirmAction({ kind: 'reset_demo' })}
              onRequestClearAllData={() => setConfirmAction({ kind: 'clear_all' })}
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
      <WarrantyDetailModal
        warranty={selectedItem?.warranty ?? null}
        status={selectedItem?.status ?? null}
        onClose={() => setSelectedWarrantyId(null)}
        onEdit={handleEditWarranty}
        onRequestDelete={(w) =>
          setConfirmAction({ kind: 'delete_warranty', id: w.id, label: w.product })
        }
        onStartClaim={handleStartClaim}
        onCopyComplaint={(w) => void copyComplaintForWarranty(w)}
        onShareOrPrint={(warranty, status, receipt) =>
          void handleShareOrPrintWarranty(warranty, status, receipt)
        }
      />

      <ClaimFormModal
        open={claimModalState.open}
        warranties={warranties}
        initialWarrantyId={claimModalState.warrantyId}
        defaultPhone={profile.phone}
        onClose={() => setClaimModalState({ open: false })}
        onSubmit={handleCreateClaim}
      />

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
        onSnooze={handleSnoozeNotification}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />

      <ConfirmModal
        open={Boolean(confirmDialogConfig)}
        title={confirmDialogConfig?.title ?? ''}
        description={confirmDialogConfig?.description ?? ''}
        confirmLabel={confirmDialogConfig?.confirmLabel}
        tone={confirmDialogConfig?.tone}
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmAction(null)}
      />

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

      {/* Print-only official document */}
      <PrintSheet payload={printPayload} profile={profile} />
    </div>
    );
  };

  return (
    <>
      <SplashScreen />
      {renderAppContent()}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print animate-toast-in fixed right-4 bottom-[88px] left-4 z-[80] mx-auto flex max-w-[380px] items-center gap-2.5 rounded-xl px-4 py-3 text-[13px] font-medium text-white shadow-lg sm:right-auto sm:left-5 sm:mx-0 lg:bottom-5 ${
            toast.tone === 'error' ? 'bg-[#a93b3b]' : 'bg-[#0f5132]'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#fca5a5]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6ee7a8]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
