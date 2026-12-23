import type {
  AppBackupData,
  Claim,
  NotificationState,
  UserProfile,
  Warranty,
} from '../types/warranty';
import { createSeedClaims, createSeedWarranties, DEFAULT_PROFILE } from './seedData';

const STORAGE_KEYS = {
  warranties: 'dhamani-warranties-v3',
  claims: 'dhamani-claims-v3',
  profile: 'dhamani-profile-v3',
  notificationStates: 'dhamani-notif-states-v3',
  alertedToday: 'dhamani-alerted-date-v3',
} as const;

export function loadWarranties(): Warranty[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.warranties) ??
      localStorage.getItem('dhamani-warranties-v2');
    if (!raw) return createSeedWarranties();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createSeedWarranties();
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
    return Array.isArray(parsed) ? parsed : createSeedClaims();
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

export function clearAllStoredKeys(): void {
  try {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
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
