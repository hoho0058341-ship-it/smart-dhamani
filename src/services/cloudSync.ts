import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, FCM_VAPID_KEY, firebaseApp } from '../firebase';
import { sanitizeVatNumber } from '../utils/cloudMerge';
import {
  buildSharedTransferDoc,
  transferClaimStatus,
  type SharedTransferRecord,
} from '../utils/transferClaim';
import type { Claim, PendingTransferRecord, PortalSession, Warranty } from '../types/warranty';

const STRING_CAPS: Record<string, number> = {
  product: 300, brand: 200, store: 300, branch: 200, invoice: 200,
  serialNumber: 200, storePhone: 40, category: 100, notes: 5000,
  receiptUrl: 2048, receiptPath: 1024, vatAmount: 64, consumerPhone: 40,
  merchantCR: 32, transferCode: 100, invoiceFingerprint: 300,
  verificationStatus: 40, refNumber: 100, warrantyId: 200,
  warrantyProduct: 300, warrantyBrand: 200, issueDescription: 5000,
  contactPhone: 40, name: 200, fullName: 200, email: 320, phone: 40,
  city: 100, avatarUrl: 2048, role: 40, merchantName: 300,
};
const LIST_CAPS: Record<string, number> = {
  auditLog: 200, serviceHistory: 200, transferHistory: 100,
};

/**
 * Remove undefined / heavy inline receipt data and shape every field to
 * what firestore.rules accepts, so one over-long field can never make the
 * whole sync fail with permission-denied. Local data is never altered.
 */
export function cleanRecordForCloud<T extends Record<string, unknown>>(
  record: T
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === null || key === 'receipt') continue;
    if (key === 'imageUrl') {
      // Inline data URLs and over-long URLs are rejected by the rules;
      // the photo itself stays on-device until Storage (Blaze) is on.
      if (typeof value === 'string' && !value.startsWith('data:') && value.length <= 2048) {
        out[key] = value;
      }
      continue;
    }
    if (key === 'vatNumber') {
      const vat = sanitizeVatNumber(value);
      if (vat) out[key] = vat;
      continue;
    }
    if (key === 'months') {
      const months = Number(value);
      if (Number.isFinite(months)) out[key] = Math.min(1200, Math.max(0, months));
      continue;
    }
    if (key === 'price') {
      if (typeof value === 'number' && Number.isFinite(value)) out[key] = String(value);
      else if (typeof value === 'string' && value.length <= 64) out[key] = value;
      continue;
    }
    if (key in LIST_CAPS) {
      if (Array.isArray(value)) out[key] = value.slice(-LIST_CAPS[key]);
      continue;
    }
    if (typeof value === 'string' && key in STRING_CAPS) {
      out[key] = value.slice(0, STRING_CAPS[key]);
      continue;
    }
    out[key] = value;
  }
  return out;
}

function cleanRecord<T extends Record<string, unknown>>(record: T): Record<string, unknown> {
  return cleanRecordForCloud(record);
}

/** Fields a locked (verified/transferred) warranty may still change. */
const LOCKED_MUTABLE_FIELDS = [
  'notes', 'serviceHistory', 'auditLog', 'returnReminderEnabled',
  'invoiceStatus', 'pendingTransferCode', 'pendingTransferExpiresAt',
  'deliveryStatus', 'claimCode', 'claimExpiresAt', 'issuedToAccountId',
  'claimedAt', 'consumerAcceptanceStatus', 'consumerRejectionReason',
  'consumerDecisionAt', 'consumerPhone', 'transferCode', 'transferHistory',
] as const;

export interface SyncResult {
  synced: number;
  failed: number;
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

/**
 * Upsert only. A record missing locally (fresh install, cleared storage,
 * other portal) must NEVER delete the cloud copy — that is how invoices
 * vanished after reinstalling. Only ids the user explicitly deleted
 * (tombstones) are removed from the cloud.
 */
async function syncCollection(
  uid: string,
  name: string,
  records: Array<{ id: string }>,
  deletedIds: string[] = []
): Promise<SyncResult> {
  const colRef = collection(db, 'users', uid, name);
  let synced = 0;
  let failed = 0;
  let firstError: unknown = null;
  // Per-record writes, not one atomic batch: a single record the rules
  // refuse (e.g. a locked warranty whose core differs from the cloud copy)
  // must not block every other invoice from reaching the account.
  for (const record of records) {
    const cleaned = cleanRecord(record as unknown as Record<string, unknown>);
    try {
      await setDoc(doc(colRef, record.id), cleaned, { merge: true });
      synced += 1;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (name === 'warranties' && code.includes('permission-denied')) {
        // Locked warranty: retry with only the fields the rules allow to
        // change (notes / service history / audit). Core data in the cloud
        // stays exactly as verified — the lock is never weakened.
        const mutable: Record<string, unknown> = {};
        for (const field of LOCKED_MUTABLE_FIELDS) {
          if (field in cleaned) mutable[field] = cleaned[field];
        }
        try {
          await setDoc(doc(colRef, record.id), mutable, { merge: true });
          synced += 1;
          continue;
        } catch (retryError) {
          firstError ??= retryError;
        }
      } else {
        firstError ??= error;
      }
      failed += 1;
    }
  }
  for (const id of deletedIds) {
    try {
      await deleteDoc(doc(colRef, id));
    } catch (error) {
      firstError ??= error;
      failed += 1;
    }
  }
  if (failed > 0 && synced === 0 && firstError) throw firstError;
  return { synced, failed };
}

export async function syncUserData(
  uid: string,
  warranties: Warranty[],
  claims: Claim[],
  deletedIds: string[] = []
): Promise<SyncResult> {
  assertOwner(uid);
  const w = await syncCollection(uid, 'warranties', warranties, deletedIds);
  const c = await syncCollection(uid, 'claims', claims, deletedIds);
  if (deletedIds.length > 0) {
    await setDoc(
      doc(db, 'users', uid, 'meta', 'tombstones'),
      { deletedIds: [...new Set(deletedIds)], updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  return { synced: w.synced + c.synced, failed: w.failed + c.failed };
}

function cleanTransfer(record: PendingTransferRecord): Record<string, unknown> {
  const { warrantySnapshot, ...rest } = record;
  return cleanRecord({
    ...rest,
    id: record.code,
    warrantySnapshot: cleanRecord(warrantySnapshot as unknown as Record<string, unknown>),
  } as Record<string, unknown>);
}

/**
 * Transfer codes live under the owner's account (users/{uid}/transfers)
 * and, while unclaimed and unexpired, are also published to the shared
 * transfers/{code} collection so a different signed-in user who knows
 * the code can redeem it. Owner-only rules made cross-account redeem
 * impossible before. An existing shared doc is never overwritten, so a
 * sender re-sync can never resurrect a code the recipient claimed.
 *
 * Root cause of the 2026-12-27 failure: the code was shown to the sender
 * immediately from local state, while publishing happened later in a
 * background effect that swallowed every error — so a code that never
 * reached transfers/{code} looked valid and the recipient got
 * "not found". Publishing is now explicit and confirmed (below) before
 * any code/QR is displayed.
 */

function codedError(code: string): Error & { code: string } {
  const err = new Error(code) as Error & { code: string };
  err.code = code;
  return err;
}

/**
 * Publish one transfer code and confirm it is really in the shared
 * collection before returning. Throws coded errors the UI translates:
 * auth/no-session | transfer/expired | transfer/claimed |
 * transfer/code-taken | transfer/publish-unconfirmed, plus raw
 * Firestore errors (permission-denied, unavailable, ...). The sender's
 * warranty itself is never touched here, so it stays put until the
 * recipient actually claims.
 */
export async function publishTransferCode(
  uid: string,
  record: PendingTransferRecord
): Promise<void> {
  assertOwner(uid);
  if (record.claimed) throw codedError('transfer/claimed');
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw codedError('transfer/expired');
  }
  const sharedRef = doc(db, 'transfers', record.code);
  const existing = await getDoc(sharedRef);
  if (existing.exists()) {
    const data = existing.data();
    if (data?.claimed) throw codedError('transfer/claimed');
    if (data?.fromUid && data.fromUid !== uid) throw codedError('transfer/code-taken');
  } else {
    await setDoc(sharedRef, buildSharedTransferDoc(record, uid));
  }
  // Owner copy (sender recovery + claim tracking). After the shared
  // publish, so a refused owner copy can never block redemption.
  await setDoc(doc(db, 'users', uid, 'transfers', record.code), cleanTransfer(record), {
    merge: true,
  });
  // Read back: only a confirmed shared doc may be shown as a valid code.
  const confirmed = await getDoc(sharedRef);
  if (
    !confirmed.exists() ||
    confirmed.data()?.claimed ||
    confirmed.data()?.fromUid !== uid
  ) {
    throw codedError('transfer/publish-unconfirmed');
  }
}

export async function syncTransfers(uid: string, transfers: PendingTransferRecord[]): Promise<void> {
  assertOwner(uid);
  let firstError: unknown = null;
  for (const record of transfers) {
    try {
      if (record.claimed || new Date(record.expiresAt).getTime() <= Date.now()) {
        await setDoc(doc(db, 'users', uid, 'transfers', record.code), cleanTransfer(record), {
          merge: true,
        });
      } else {
        await publishTransferCode(uid, record);
      }
    } catch (error) {
      // Already redeemed is a finished state, not a sync failure.
      if ((error as { code?: string })?.code === 'transfer/claimed') continue;
      firstError ??= error;
    }
  }
  if (firstError) throw firstError;
}

/**
 * Atomically claim a shared transfer code for the signed-in recipient.
 * The transaction guarantees the code can be redeemed only once, even
 * if two people enter it at the same moment. Throws coded errors:
 * transfer/not-found | transfer/claimed | transfer/expired | transfer/own-code.
 */
export async function claimSharedTransfer(
  code: string,
  ownerLabel: string
): Promise<SharedTransferRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    const err = new Error('no-session') as Error & { code: string };
    err.code = 'auth/no-session';
    throw err;
  }
  const ref = doc(db, 'transfers', code);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const record = snap.exists()
      ? { ...(snap.data() as SharedTransferRecord), code: snap.id }
      : null;
    const status = transferClaimStatus(record, uid);
    if (status !== 'ok' || !record) {
      const err = new Error(status) as Error & { code: string };
      err.code = `transfer/${status}`;
      throw err;
    }
    tx.update(ref, {
      claimed: true,
      status: 'claimed',
      claimedBy: ownerLabel.slice(0, 200),
      claimedByUid: uid,
      claimedAt: new Date().toISOString(),
    });
    return record;
  });
}

export async function loadTransfers(uid: string): Promise<PendingTransferRecord[]> {
  assertOwner(uid);
  const snap = await getDocs(collection(db, 'users', uid, 'transfers'));
  const records = snap.docs.map((d) => ({ ...(d.data() as PendingTransferRecord), code: d.id }));
  // The shared doc is the claim source of truth: a code the recipient
  // claimed must read as claimed here too, so sender-side recovery can
  // never resurrect a warranty whose ownership really moved.
  await Promise.all(
    records
      .filter((r) => !r.claimed)
      .map(async (r) => {
        try {
          const shared = await getDoc(doc(db, 'transfers', r.code));
          if (shared.exists() && shared.data()?.claimed) r.claimed = true;
        } catch {
          /* offline: owner copy stands until next load */
        }
      })
  );
  return records;
}

export async function loadUserData(
  uid: string
): Promise<{ warranties: Warranty[]; claims: Claim[]; deletedIds: string[] }> {
  assertOwner(uid);
  const [wSnap, cSnap, tombSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'warranties')),
    getDocs(collection(db, 'users', uid, 'claims')),
    getDoc(doc(db, 'users', uid, 'meta', 'tombstones')),
  ]);
  const tomb = tombSnap.exists() ? (tombSnap.data().deletedIds as unknown) : [];
  return {
    warranties: wSnap.docs.map((d) => ({ ...(d.data() as Warranty), id: d.id })),
    claims: cSnap.docs.map((d) => ({ ...(d.data() as Claim), id: d.id })),
    deletedIds: Array.isArray(tomb) ? tomb.filter((x) => typeof x === 'string') : [],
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
  vatAmount?: string;
  date?: string;
  storeName?: string;
  invoice?: string;
  product?: string;
  months?: string;
}

/** OCR runs in a Cloud Function; no OCR/API key ever ships in the client. */
export async function ocrInvoice(imageBase64: string, mimeType: string): Promise<OcrInvoiceResult> {
  const { httpsCallable, getFunctions } = await import('firebase/functions');
  const callable = httpsCallable<{ imageBase64: string; mimeType: string }, OcrInvoiceResult>(
    getFunctions(firebaseApp),
    'ocrInvoice'
  );
  if (!auth.currentUser) {
    const err = new Error('no-session') as Error & { code: string };
    err.code = 'auth/no-session';
    throw err;
  }
  const result = await callable({ imageBase64, mimeType });
  const data = result.data as unknown as {
    text: string;
    fields?: {
      totalAmount?: number | string;
      vatNumber?: string;
      vatAmount?: number | string;
      date?: string;
      storeName?: string;
      invoice?: string;
      product?: string;
      months?: number | string;
    };
  };
  // Client-side parse of the returned text fills any field the server
  // extractor did not return yet (invoice/product/warranty months).
  const { extractOcrFields, formatAmountEn } = await import('../utils/ocrFields');
  const parsed = extractOcrFields(data.text || '');
  return {
    text: data.text,
    totalAmount: formatAmountEn(data.fields?.totalAmount ?? parsed.totalAmount) || undefined,
    vatNumber: data.fields?.vatNumber || parsed.vatNumber,
    vatAmount: formatAmountEn(data.fields?.vatAmount ?? parsed.vatAmount) || undefined,
    date: data.fields?.date || parsed.date,
    storeName: data.fields?.storeName || parsed.store,
    invoice: data.fields?.invoice || parsed.invoice,
    product: data.fields?.product || parsed.product,
    months: data.fields?.months != null ? String(data.fields.months) : parsed.months,
  };
}

export async function deleteFcmToken(uid: string, token: string): Promise<void> {
  assertOwner(uid);
  await deleteDoc(doc(db, 'users', uid, 'fcmTokens', token));
}
