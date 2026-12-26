import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, FCM_VAPID_KEY, firebaseApp } from '../firebase';
import { sanitizeVatNumber } from '../utils/cloudMerge';
import type { Claim, PortalSession, Warranty } from '../types/warranty';

/** Remove undefined / heavy inline receipt data before writing to Firestore. */
function cleanRecord<T extends Record<string, unknown>>(record: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || key === 'receipt') continue;
    if (key === 'imageUrl' && typeof value === 'string' && value.startsWith('data:')) continue;
    if (key === 'vatNumber') {
      const vat = sanitizeVatNumber(value);
      if (vat) out[key] = vat;
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Cloud paths are owner-only: never write/read without a matching session. */
function assertOwner(uid: string): void {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    const err = new Error('no-session') as Error & { code: string };
    err.code = 'auth/no-session';
    throw err;
  }
}

export async function saveUserProfile(session: PortalSession): Promise<void> {
  if (!session.accountId) return;
  assertOwner(session.accountId);
  await setDoc(
    doc(db, 'users', session.accountId),
    cleanRecord({
      role: session.role,
      fullName: session.fullName,
      merchantName: session.merchantName,
      merchantCR: session.merchantCR,
      branch: session.branch,
      phone: session.phone,
      email: session.email,
      city: session.city,
      updatedAt: serverTimestamp(),
    } as Record<string, unknown>),
    { merge: true }
  );
}

export async function loadUserProfile(uid: string): Promise<Partial<PortalSession> | null> {
  assertOwner(uid);
  const profileSnap = await getDoc(doc(db, 'users', uid));
  return profileSnap.exists() ? (profileSnap.data() as Partial<PortalSession>) : null;
}

async function syncCollection(uid: string, name: string, records: Array<{ id: string }>) {
  const colRef = collection(db, 'users', uid, name);
  const existing = await getDocs(colRef);
  const keep = new Set(records.map((r) => r.id));
  const batch = writeBatch(db);
  for (const record of records) {
    batch.set(doc(colRef, record.id), cleanRecord(record as unknown as Record<string, unknown>), {
      merge: true,
    });
  }
  existing.forEach((d) => {
    if (!keep.has(d.id)) batch.delete(d.ref);
  });
  await batch.commit();
}

export async function syncUserData(
  uid: string,
  warranties: Warranty[],
  claims: Claim[]
): Promise<void> {
  assertOwner(uid);
  await syncCollection(uid, 'warranties', warranties);
  await syncCollection(uid, 'claims', claims);
}

export async function loadUserData(
  uid: string
): Promise<{ warranties: Warranty[]; claims: Claim[] }> {
  assertOwner(uid);
  const [wSnap, cSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'warranties')),
    getDocs(collection(db, 'users', uid, 'claims')),
  ]);
  return {
    warranties: wSnap.docs.map((d) => ({ ...(d.data() as Warranty), id: d.id })),
    claims: cSnap.docs.map((d) => ({ ...(d.data() as Claim), id: d.id })),
  };
}

/** Ask notification permission, register the FCM token under the user. */
export async function registerPushNotifications(
  uid: string,
  onForeground: (title: string, body: string) => void
): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return false;
  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return false;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;
    const { getMessaging, getToken, onMessage, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) return false;
    // Dedicated scope: registering at the root scope would replace the
    // app's own service worker (offline/install) with the messaging one.
    const registration = await navigator.serviceWorker.register(
      `${import.meta.env.BASE_URL}firebase-messaging-sw.js`,
      { scope: `${import.meta.env.BASE_URL}firebase-cloud-messaging-push-scope` }
    );
    const messaging = getMessaging(firebaseApp);
    const token = await getToken(messaging, {
      vapidKey: FCM_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    if (!token) return false;
    await setDoc(doc(db, 'users', uid, 'fcmTokens', token), {
      token,
      platform: 'web',
      updatedAt: serverTimestamp(),
    });
    onMessage(messaging, (payload) => {
      onForeground(
        payload.notification?.title || 'إضافة فاتورة جديدة مقبولة',
        payload.notification?.body || ''
      );
    });
    return true;
  } catch {
    return false;
  }
}

/** Local notification shown as soon as an invoice/warranty is accepted. */
export async function notifyInvoiceAccepted(detail: string): Promise<void> {
  const title = 'إضافة فاتورة جديدة مقبولة';
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration) {
        await registration.showNotification(title, {
          body: detail,
          icon: `${import.meta.env.BASE_URL}icon-192.png`,
          dir: 'rtl',
          lang: 'ar',
        });
        return;
      }
      new Notification(title, { body: detail });
    }
  } catch {
    /* toast in the UI still confirms the save */
  }
}

export interface OcrInvoiceResult {
  text: string;
  totalAmount?: string;
  vatNumber?: string;
  date?: string;
  storeName?: string;
}

/** OCR runs in a Cloud Function; no OCR/API key ever ships in the client. */
export async function ocrInvoice(imageBase64: string, mimeType: string): Promise<OcrInvoiceResult> {
  const callable = httpsCallable<{ imageBase64: string; mimeType: string }, OcrInvoiceResult>(
    functions,
    'ocrInvoice'
  );
  const result = await callable({ imageBase64, mimeType });
  const data = result.data as unknown as {
    text: string;
    fields?: { totalAmount?: number | string; vatNumber?: string; date?: string };
  };
  return {
    text: data.text,
    totalAmount: data.fields?.totalAmount != null ? String(data.fields.totalAmount) : undefined,
    vatNumber: data.fields?.vatNumber,
    date: data.fields?.date,
  };
}

export async function deleteFcmToken(uid: string, token: string): Promise<void> {
  assertOwner(uid);
  await deleteDoc(doc(db, 'users', uid, 'fcmTokens', token));
}
