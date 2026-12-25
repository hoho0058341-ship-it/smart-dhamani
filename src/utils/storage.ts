import type {
  AppBackupData,
  Claim,
  MerchantBranch,
  MerchantOffer,
  MerchantSettings,
  NotificationState,
  PendingTransferRecord,
  PortalSession,
  SecurityAlertEvent,
  StoredPortalAccount,
  UserProfile,
  Warranty,
} from '../types/warranty';
import {
  createSeedBranches,
  createSeedClaims,
  createSeedOffers,
  createSeedWarranties,
  DEFAULT_MERCHANT_SETTINGS,
  DEFAULT_PROFILE,
} from './seedData';

const STORAGE_KEYS = {
  warranties: 'dhamani-warranties-v3',
  claims: 'dhamani-claims-v3',
  profile: 'dhamani-profile-v3',
  notificationStates: 'dhamani-notif-states-v3',
  alertedToday: 'dhamani-alerted-date-v3',
  portalSession: 'dhamani-portal-session-v1',
  portalAccounts: 'dhamani-portal-accounts-v1',
  merchantOffers: 'dhamani-merchant-offers-v1',
  merchantBranches: 'dhamani-merchant-branches-v1',
  merchantSettings: 'dhamani-merchant-settings-v1',
  securityAlerts: 'dhamani-security-alerts-v1',
  pendingTransfers: 'dhamani-transfers-v1',
  language: 'dhamani-language-v1',
} as const;

export function loadWarranties(): Warranty[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.warranties) ??
      localStorage.getItem('dhamani-warranties-v2');
    if (!raw) return createSeedWarranties();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return createSeedWarranties();
    return parsed
      .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
      .map((w, idx) => ({
        ...(w as unknown as Warranty),
        id: typeof w.id === 'string' && w.id ? w.id : `legacy-w-${idx}`,
        product: typeof w.product === 'string' ? w.product : '',
        brand: typeof w.brand === 'string' ? w.brand : '',
        store: typeof w.store === 'string' ? w.store : '',
        invoice: typeof w.invoice === 'string' ? w.invoice : '',
        purchase: typeof w.purchase === 'string' && w.purchase ? w.purchase : '2026-01-01',
        months:
          typeof w.months === 'number' && Number.isFinite(w.months) && w.months > 0
            ? w.months
            : Number(w.months) > 0
              ? Number(w.months)
              : 12,
        price: typeof w.price === 'string' ? w.price : String(w.price ?? ''),
        category:
          typeof w.category === 'string' && w.category
            ? (w.category as Warranty['category'])
            : 'أخرى',
        notes: typeof w.notes === 'string' ? w.notes : '',
        createdAt: typeof w.createdAt === 'string' && w.createdAt ? w.createdAt : '2026-01-01',
      }));
  } catch {
    return createSeedWarranties();
  }
}

export function saveWarranties(warranties: Warranty[]): boolean {
  try {
    // Strip heavy base64 dataUrl before saving lightweight records into localStorage
    const lightweight = warranties.map((w) => {
      const { receipt, ...rest } = w;
      if (receipt && !rest.receiptMeta) {
        rest.receiptMeta = {
          name: receipt.name,
          mimeType: receipt.mimeType,
          sizeBytes: receipt.sizeBytes,
        };
      }
      return rest;
    });
    localStorage.setItem(STORAGE_KEYS.warranties, JSON.stringify(lightweight));
    return true;
  } catch {
    return false;
  }
}

export function loadClaims(): Claim[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.claims) ??
      localStorage.getItem('dhamani-claims-v2');
    if (!raw) return createSeedClaims();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return createSeedClaims();
    return parsed
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c, idx) => ({
        ...(c as unknown as Claim),
        id: typeof c.id === 'string' && c.id ? c.id : `legacy-c-${idx}`,
        refNumber: typeof c.refNumber === 'string' ? c.refNumber : '',
        warrantyId: typeof c.warrantyId === 'string' ? c.warrantyId : '',
        warrantyProduct: typeof c.warrantyProduct === 'string' ? c.warrantyProduct : '',
        warrantyBrand: typeof c.warrantyBrand === 'string' ? c.warrantyBrand : '',
        store: typeof c.store === 'string' ? c.store : '',
        invoice: typeof c.invoice === 'string' ? c.invoice : '',
        type:
          c.type === 'repair' || c.type === 'replacement' || c.type === 'refund'
            ? c.type
            : 'repair',
        status:
          c.status === 'under_review' ||
          c.status === 'approved' ||
          c.status === 'rejected' ||
          c.status === 'completed'
            ? c.status
            : 'under_review',
        issueDescription: typeof c.issueDescription === 'string' ? c.issueDescription : '',
        contactPhone: typeof c.contactPhone === 'string' ? c.contactPhone : '',
        createdAt: typeof c.createdAt === 'string' && c.createdAt ? c.createdAt : '2026-01-01',
        updatedAt: typeof c.updatedAt === 'string' && c.updatedAt ? c.updatedAt : '2026-01-01',
      }));
  } catch {
    return createSeedClaims();
  }
}

export function saveClaims(claims: Claim[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.claims, JSON.stringify(claims));
    return true;
  } catch {
    return false;
  }
}

export function loadProfile(): UserProfile {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.profile) ??
      localStorage.getItem('dhamani-profile-v2');
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PROFILE;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      warningThresholdDays:
        typeof parsed.warningThresholdDays === 'number' && parsed.warningThresholdDays >= 1
          ? parsed.warningThresholdDays
          : DEFAULT_PROFILE.warningThresholdDays,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean'
          ? parsed.notificationsEnabled
          : DEFAULT_PROFILE.notificationsEnabled,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: UserProfile): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function loadNotificationStates(): Record<string, NotificationState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.notificationStates);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveNotificationStates(states: Record<string, NotificationState>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.notificationStates, JSON.stringify(states));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAlertedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.alertedToday);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAlertedMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.alertedToday, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function loadPortalSession(): PortalSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.portalSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.role !== 'consumer' && parsed.role !== 'merchant')) {
      return null;
    }
    return parsed as PortalSession;
  } catch {
    return null;
  }
}

export function savePortalSession(session: PortalSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.portalSession);
    } else {
      localStorage.setItem(STORAGE_KEYS.portalSession, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadPortalAccounts(): StoredPortalAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.portalAccounts);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPortalAccount[]) : [];
  } catch {
    return [];
  }
}

export function savePortalAccounts(accounts: StoredPortalAccount[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.portalAccounts, JSON.stringify(accounts));
    return true;
  } catch {
    return false;
  }
}

export async function hashPortalSecret(secret: string): Promise<string> {
  const normalized = secret.trim();
  if (!normalized) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(`dhamani-v1:${normalized}`);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

export function loadMerchantOffers(): MerchantOffer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.merchantOffers);
    if (!raw) return createSeedOffers();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MerchantOffer[]) : createSeedOffers();
  } catch {
    return createSeedOffers();
  }
}

export function saveMerchantOffers(offers: MerchantOffer[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.merchantOffers, JSON.stringify(offers));
    return true;
  } catch {
    return false;
  }
}

export function loadMerchantBranches(): MerchantBranch[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.merchantBranches);
    if (!raw) return createSeedBranches();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MerchantBranch[]) : createSeedBranches();
  } catch {
    return createSeedBranches();
  }
}

export function saveMerchantBranches(branches: MerchantBranch[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.merchantBranches, JSON.stringify(branches));
    return true;
  } catch {
    return false;
  }
}

export function loadMerchantSettings(): MerchantSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.merchantSettings);
    if (!raw) return DEFAULT_MERCHANT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_MERCHANT_SETTINGS;
    return { ...DEFAULT_MERCHANT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_MERCHANT_SETTINGS;
  }
}

export function saveMerchantSettings(settings: MerchantSettings): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.merchantSettings, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadSecurityAlerts(): SecurityAlertEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.securityAlerts);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SecurityAlertEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveSecurityAlerts(alerts: SecurityAlertEvent[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.securityAlerts, JSON.stringify(alerts.slice(0, 100)));
    return true;
  } catch {
    return false;
  }
}

export function loadPendingTransfers(): PendingTransferRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.pendingTransfers);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingTransferRecord[]) : [];
  } catch {
    return [];
  }
}

export function savePendingTransfers(transfers: PendingTransferRecord[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.pendingTransfers, JSON.stringify(transfers));
    return true;
  } catch {
    return false;
  }
}

export function loadLanguagePreference(): 'ar' | 'en' {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.language);
    return raw === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

export function saveLanguagePreference(lang: 'ar' | 'en'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.language, lang);
  } catch {
    // Ignore storage errors
  }
}

export function clearAllStoredKeys(): void {
  try {
    Object.values(STORAGE_KEYS).forEach((k) => {
      if (k !== STORAGE_KEYS.language) {
        localStorage.removeItem(k);
      }
    });
    localStorage.removeItem('dhamani-warranties-v2');
    localStorage.removeItem('dhamani-claims-v2');
    localStorage.removeItem('dhamani-profile-v2');
  } catch {
    // Ignore
  }
}

export function createBackupPayload(
  profile: UserProfile,
  warranties: Warranty[],
  claims: Claim[]
): AppBackupData {
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    profile,
    warranties,
    claims,
  };
}

export function parseBackupPayload(jsonText: string): AppBackupData | null {
  try {
    const data = JSON.parse(jsonText);
    if (
      !data ||
      typeof data !== 'object' ||
      !Array.isArray(data.warranties) ||
      !Array.isArray(data.claims)
    ) {
      return null;
    }
    const profile: UserProfile = {
      ...DEFAULT_PROFILE,
      ...(data.profile && typeof data.profile === 'object' ? data.profile : {}),
    };
    return {
      version: typeof data.version === 'number' ? data.version : 3,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
      profile,
      warranties: data.warranties,
      claims: data.claims,
    };
  } catch {
    return null;
  }
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
