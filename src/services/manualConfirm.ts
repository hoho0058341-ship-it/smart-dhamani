import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Warranty } from '../types/warranty';
import { normalizePhone } from '../utils/acceptPhone';
import { getSiteBaseUrl } from '../utils/siteUrl';
import {
  buildConfirmPayload,
  generateConfirmationCode,
  type ManualConfirmRequest,
} from '../utils/verificationLevel';

function codedError(code: string): Error & { code: string } {
  const err = new Error(code) as Error & { code: string };
  err.code = code;
  return err;
}

/** Merchant app link for a confirmation request (domain-ready). */
export function merchantConfirmUrl(code: string): string {
  const base = getSiteBaseUrl();
  const merchantBase = base.includes('/smart-dhamani/')
    ? base.replace('/smart-dhamani/', '/smart-dhamani-merchant/')
    : 'https://smart-dhamani.github.io/smart-dhamani-merchant/';
  return `${merchantBase}?confirm=${encodeURIComponent(code)}`;
}

function toRequest(id: string, raw: Record<string, unknown>): ManualConfirmRequest {
  const ts = (v: unknown) =>
    v && typeof (v as { toDate?: unknown }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate().toISOString()
      : String(v ?? '');
  return {
    ...(raw as unknown as ManualConfirmRequest),
    code: id,
    createdAt: ts(raw.createdAt),
    expiresAt: ts(raw.expiresAt),
    decidedAt: raw.decidedAt ? ts(raw.decidedAt) : undefined,
  };
}

/**
 * Create a store-confirmation request for a manual warranty and confirm
 * it is really stored before any link/QR is shown (same publish-and-
 * read-back pattern as transfer codes). 24h expiry, enforced in rules
 * with a server timestamp. Throws coded errors the UI translates.
 */
export async function createManualConfirmRequest(
  uid: string,
  warranty: Warranty
): Promise<ManualConfirmRequest> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) throw codedError('auth/no-session');
  const payload = buildConfirmPayload(warranty);
  const code = generateConfirmationCode();
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const request: ManualConfirmRequest = {
    code,
    consumerUid: uid,
    warrantyId: warranty.id,
    status: 'pending',
    targetVat: payload.vatNumber,
    targetPhoneNormalized: normalizePhone(warranty.storePhone),
    targetStoreName: warranty.store.slice(0, 300),
    payload,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  const ref = doc(db, 'manualConfirmRequests', code);
  await setDoc(ref, {
    ...request,
    createdAt: Timestamp.fromDate(now),
    expiresAt: Timestamp.fromDate(expires),
  });
  const confirmed = await getDoc(ref);
  if (!confirmed.exists() || confirmed.data()?.consumerUid !== uid) {
    throw codedError('confirm/publish-unconfirmed');
  }
  return toRequest(code, confirmed.data() as Record<string, unknown>);
}

/** Live mirror of my confirmation requests (store decisions arrive). */
export function subscribeMyConfirmRequests(
  uid: string,
  onData: (requests: ManualConfirmRequest[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'manualConfirmRequests'), where('consumerUid', '==', uid)),
    (snap) =>
      onData(
        snap.docs.map((d) => toRequest(d.id, d.data() as Record<string, unknown>))
      ),
    () => undefined
  );
}
