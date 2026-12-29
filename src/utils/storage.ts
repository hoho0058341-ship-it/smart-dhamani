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
import { DEFAULT_MERCHANT_SETTINGS, DEFAULT_PROFILE } from './seedData';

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
  deletedIds: 'dhamani-deleted-ids-v1',
  warrantiesBackup: 'dhamani-warranties-backup-v1',
  claimsBackup: 'dhamani-claims-backup-v1',
} as const;

export function loadWarranties(): Warranty[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.warranties) ??
      localStorage.getItem('dhamani-warranties-v2') ??
      localStorage.getItem(STORAGE_KEYS.warrantiesBackup);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
      .filter((w) => !(typeof w.id === 'string' && w.id.startsWith('seed-')))
      .map((w, idx) => ({
        ...(w as unknown as Warranty),
        id: typeof w.id === 'string' && w.id ? w.id : `legacy-w-${idx}`,
        product: typeof w.product === 'string' ? w.product : '',
        brand: typeof w.brand === 'string' ? w.brand : '',
        store: typeof w.store === 'string' ? w.store : '',
        invoice: typeof w.invoice === 'string' ? w.invoice : '',
        purchase: typeof w.purchase === 'string' && w.purchase ? w.purchase : '2026-01-01',
        months:
          typeof w.warrantyDays === 'number' && w.warrantyDays > 0
            ? Math.max(0, Number(w.months) || 0)
            : typeof w.months === 'number' && Number.isFinite(w.months) && w.months > 0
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
    return [];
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
    const serialized = JSON.stringify(lightweight);
    localStorage.setItem(STORAGE_KEYS.warranties, serialized);
    if (lightweight.length > 0) {
      localStorage.setItem(STORAGE_KEYS.warrantiesBackup, serialized);
    }
    return true;
  } catch {
    return false;
  }
}

export function loadClaims(): Claim[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.claims) ??
      localStorage.getItem('dhamani-claims-v2') ??
      localStorage.getItem(STORAGE_KEYS.claimsBackup);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .filter((c) => !(typeof c.id === 'string' && c.id.startsWith('claim-seed-')))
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
    return [];
  }
}

export function saveClaims(claims: Claim[]): boolean {
  try {
    const serialized = JSON.stringify(claims);
    localStorage.setItem(STORAGE_KEYS.claims, serialized);
    if (claims.length > 0) {
      localStorage.setItem(STORAGE_KEYS.claimsBackup, serialized);
    }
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
    const merged = { ...DEFAULT_PROFILE, ...parsed };
    if (merged.phone === '0501234567') merged.phone = '';
    return {
      ...merged,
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
    if (!Array.isArray(parsed)) return [];
    // Privacy: never keep credential material in localStorage. Legacy
    // local-only accounts stored a salted hash; strip it on first load
    // (real sign-in is Firebase Auth, which manages its own session).
    const clean = parsed.map((a) => {
      const { passwordHash: _drop, ...rest } = (a ?? {}) as Record<string, unknown>;
      return rest as unknown as StoredPortalAccount;
    });
    try { localStorage.setItem(STORAGE_KEYS.portalAccounts, JSON.stringify(clean)); } catch { /* ignore */ }
    return clean;
  } catch {
    return [];
  }
}

export function savePortalAccounts(accounts: StoredPortalAccount[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.portalAccounts, JSON.stringify(accounts.map((a) => { const { passwordHash: _drop, ...rest } = a as unknown as Record<string, unknown>; return rest; })));
    return true;
  } catch {
    return false;
  }
}

const PBKDF2_ITERATIONS = 210_000;
const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function pbkdf2(secret: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    key,
    256
  );
  return new Uint8Array(bits);
}

/** Salted PBKDF2 for legacy local portal hashes; real auth is Firebase. */
export async function hashPortalSecret(secret: string): Promise<string> {
  const normalized = secret.trim();
  if (!normalized) return '';
  if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('crypto_unavailable');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(normalized, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPortalSecret(secret: string, stored: string): Promise<boolean> {
  const normalized = secret.trim();
  if (!normalized || !stored) return false;
  try {
    if (stored.startsWith('pbkdf2$')) {
      const [, iterRaw, saltRaw, hashRaw] = stored.split('$');
      const iterations = Number(iterRaw);
      if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 1_000_000) return false;
      const expected = fromB64(hashRaw);
      const actual = await pbkdf2(normalized, fromB64(saltRaw), iterations);
      if (actual.length !== expected.length) return false;
      let diff = 0;
      actual.forEach((b, i) => { diff |= b ^ expected[i]; });
      return diff === 0;
    }
    // Legacy unsalted SHA-256 / FNV hashes: verify once so login can upgrade them.
    const encoded = new TextEncoder().encode(`dhamani-v1:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const legacy = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    if (stored === legacy) return true;
    let h = 2166136261;
    for (let i = 0; i < normalized.length; i++) { h ^= normalized.charCodeAt(i); h = Math.imul(h, 16777619); }
    return stored === `fnv-${(h >>> 0).toString(16)}`;
  } catch {
    return false;
  }
}

export function isLegacyPortalHash(stored: string): boolean {
  return Boolean(stored) && !stored.startsWith('pbkdf2$');
}

export function loadMerchantOffers(): MerchantOffer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.merchantOffers);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MerchantOffer[]) : [];
  } catch {
    return [];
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
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MerchantBranch[]) : [];
  } catch {
    return [];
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

export function loadDeletedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.deletedIds);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDeletedIds(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.deletedIds, JSON.stringify([...new Set(ids)]));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllStoredKeys(): void {
  try {
    Object.values(STORAGE_KEYS).forEach((k) => {
      if (
        k !== STORAGE_KEYS.language &&
        k !== STORAGE_KEYS.deletedIds
      ) {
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
    if (data.warranties.length > 5000 || data.claims.length > 5000) return null;
    const cleanText = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
    const cleanReceipt = (r: unknown) => {
      if (!r || typeof r !== 'object') return undefined;
      const rec = r as Record<string, unknown>;
      const dataUrl = typeof rec.dataUrl === 'string' ? rec.dataUrl : '';
      const safeDataUrl =
        dataUrl.length <= 20_000_000 &&
        /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(dataUrl)
          ? dataUrl
          : '';
      if (!safeDataUrl) return undefined;
      return {
        name: cleanText(rec.name, 255) || 'receipt',
        mimeType: cleanText(rec.mimeType, 100),
        sizeBytes: typeof rec.sizeBytes === 'number' ? rec.sizeBytes : 0,
        dataUrl: safeDataUrl,
      };
    };
    const rawProfile = data.profile && typeof data.profile === 'object' ? data.profile : {};
    const profile: UserProfile = {
      ...DEFAULT_PROFILE,
      name: cleanText(rawProfile.name, 200) || DEFAULT_PROFILE.name,
      email: cleanText(rawProfile.email, 320),
      phone: cleanText(rawProfile.phone, 40),
      city: cleanText(rawProfile.city, 100),
      warningThresholdDays:
        typeof rawProfile.warningThresholdDays === 'number' &&
        rawProfile.warningThresholdDays >= 1 &&
        rawProfile.warningThresholdDays <= 365
          ? rawProfile.warningThresholdDays
          : DEFAULT_PROFILE.warningThresholdDays,
      notificationsEnabled: rawProfile.notificationsEnabled === true,
    };
    return {
      version: typeof data.version === 'number' ? data.version : 3,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
      profile,
      warranties: data.warranties
        .filter((w: unknown) => Boolean(w && typeof w === 'object'))
        .map((w: Record<string, unknown>, idx: number) => ({
          ...(w as unknown as Warranty),
          id: cleanText(w.id, 100) || `imported-w-${idx}`,
          product: cleanText(w.product, 500),
          brand: cleanText(w.brand, 200),
          store: cleanText(w.store, 200),
          invoice: cleanText(w.invoice, 200),
          notes: cleanText(w.notes, 5000),
          receipt: cleanReceipt(w.receipt),
        })),
      claims: data.claims
        .filter((c: unknown) => Boolean(c && typeof c === 'object'))
        .map((c: Record<string, unknown>, idx: number) => ({
          ...(c as unknown as Claim),
          id: cleanText(c.id, 100) || `imported-c-${idx}`,
          issueDescription: cleanText(c.issueDescription, 5000),
        })),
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
