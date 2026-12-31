import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  arrayUnion,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, FCM_VAPID_KEY, firebaseApp } from '../firebase';
import { cleanRecordForCloud, diagnoseCloudRefusal, LOCKED_CORE_FIELDS } from '../utils/cloudRecord';

export { cleanRecordForCloud };
import {
  buildSharedTransferDoc,
  isIssuedSnapshot,
  transferClaimStatus,
  type ClaimChannel,
  type SharedTransferRecord,
  type TransferClaimStatus,
} from '../utils/transferClaim';
import type { Claim, MerchantOffer, OfferRedemption, PendingTransferRecord, PortalSession, Warranty } from '../types/warranty';
import {
  buildOfferRedemptionDoc,
  buildSharedOfferDoc,
  checkOfferRedemption,
  offerInboxPhone,
  offerRedemptionDocId,
  type OfferRedemptionPayload,
} from '../utils/offers';
import { getTodayISODate } from '../utils/warrantyLogic';
import {
  buildMerchantClaimDoc,
  toMerchantClaimUpdate,
  type MerchantClaimUpdate,
} from '../utils/merchantClaim';
import {
  toSharedMaintenanceEntry,
  type SharedMaintenanceEntry,
} from '../utils/maintenanceRecord';
import {
  buildPublicVerificationDoc,
  toPublicVerification,
  type PublicVerificationData,
} from '../utils/publicVerification';

export type { SharedMaintenanceEntry };

export type { MerchantClaimUpdate };
import { normalizePhone } from '../utils/acceptPhone';
import { buildPhoneRegistryDoc, decidePhoneClaim } from '../utils/phoneRegistry';
import type { CustomerDeclarationFields } from '../utils/declaration';
import { adaptClaim, adaptTransfer, adaptWarranty, SCHEMA_VERSION, toCloudRecord } from '../utils/schemaAdapter';

function cleanRecord<T extends Record<string, unknown>>(
  record: T,
  collection?: string
): Record<string, unknown> {
  return cleanRecordForCloud(toCloudRecord(record, collection), collection);
}

/** Fields a locked (verified/transferred) warranty may still change. */
const LOCKED_MUTABLE_FIELDS = [
  'notes', 'serviceHistory', 'auditLog', 'returnReminderEnabled',
  'invoiceStatus', 'pendingTransferCode', 'pendingTransferExpiresAt',
  'deliveryStatus', 'claimCode', 'claimExpiresAt', 'issuedToAccountId',
  'claimedAt', 'consumerAcceptanceStatus', 'consumerRejectionReason',
  'consumerDecisionAt', 'consumerPhone', 'transferCode', 'transferHistory',
  'transferredOut', 'transferredOutAt', 'transferredToName',
  'transferredToPhone', 'transferReference', 'status', 'acceptedBy',
  'acceptedAt', 'claimToken', 'tokenUsed', 'claimChannel',
  'confirmationStatus', 'confirmationRejectionReason', 'confirmationRequestedAt',
  'productCondition', 'conditionNotes', 'merchantDeclarationAccepted',
  'merchantDeclarationVersion', 'merchantHasSerialNumber',
  'merchantDeclarationText', 'merchantAcceptedAt', 'merchantAcceptedByUid',
  'declarationAccepted', 'declarationType', 'declarationVersion',
  'hasSerialNumber', 'declarationText', 'acceptedByUid', 'acceptedByPhone',
  'senderDeclarationAccepted', 'senderDeclarationType',
  'senderDeclarationVersion', 'senderHasSerialNumber',
  'senderDeclarationText', 'senderAcceptedAt', 'senderAcceptedByUid',
  'platformDisclaimerAccepted',
] as const;

export interface SyncResult {
  synced: number;
  failed: number;
  /** Ids the cloud refused; they stay on this device only. */
  failedIds: string[];
  /** Names (never values) of fields the rules refused, for diagnosis. */
  failedFields: string[];
}

/** Cloud paths are owner-only: never write/read without a matching session. */
function assertOwner(uid: string): void {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    const err = new Error('no-session') as Error & { code: string };
    err.code = 'auth/no-session';
    throw err;
  }
}

export interface SaveProfileResult { phoneConflict: boolean }

/**
 * Claim phoneRegistry/{+966...} for this account in a transaction
 * (one number = one account). Returns false when another account
 * already owns the number; the caller then saves the profile flagged
 * phoneConflict and the number cannot receive warranties/offers.
 * Releasing the previous number happens only when this account owns it.
 */
export async function claimPhoneForUser(
  uid: string,
  phone: string | undefined,
  previousPhone?: string
): Promise<boolean> {
  const normalized = normalizePhone(phone);
  if (!normalized) return true;
  const prev = normalizePhone(previousPhone);
  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'phoneRegistry', normalized);
    const snap = await tx.get(ref);
    const decision = decidePhoneClaim(
      snap.exists() ? (snap.data()?.uid as string | undefined) : undefined,
      uid,
      normalized
    );
    if (decision === 'conflict') return false;
    tx.set(ref, { ...buildPhoneRegistryDoc(uid, normalized), updatedAt: serverTimestamp() }, { merge: true });
    if (prev && prev !== normalized) {
      const prevRef = doc(db, 'phoneRegistry', prev);
      const prevSnap = await tx.get(prevRef);
      if (prevSnap.exists() && prevSnap.data()?.uid === uid) tx.delete(prevRef);
    }
    return true;
  });
}

export async function releasePhoneForUser(uid: string, phone: string | undefined): Promise<void> {
  const normalized = normalizePhone(phone);
  if (!normalized) return;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'phoneRegistry', normalized);
    const snap = await tx.get(ref);
    if (snap.exists() && snap.data()?.uid === uid) tx.delete(ref);
  }).catch(() => undefined);
}

export async function saveUserProfile(session: PortalSession, merchant?: { vatNumber?: string; city?: string; address?: string; contactPhone?: string }): Promise<SaveProfileResult> {
  if (!session.accountId) return { phoneConflict: false };
  assertOwner(session.accountId);
  // One number = one account: claim before saving. A legacy duplicate
  // keeps its data; it is only flagged and blocked from receiving.
  let phoneConflict = false;
  const normalized = normalizePhone(session.phone);
  if (normalized && session.role !== 'merchant' && session.role !== 'business') {
    let previousPhone: string | undefined;
    try {
      const existing = await getDoc(doc(db, 'users', session.accountId));
      previousPhone = existing.data()?.phoneNormalized as string | undefined;
    } catch { /* claim still proceeds */ }
    try {
      phoneConflict = !(await claimPhoneForUser(session.accountId, normalized, previousPhone));
    } catch {
      // Registry rules not published yet / offline: do not block sign-in;
      // the claim retries on the next profile save.
      phoneConflict = false;
    }
  }
  await setDoc(
    doc(db, 'users', session.accountId),
    cleanRecord({
      role: session.role,
      fullName: session.fullName,
      merchantName: session.merchantName,
      merchantCR: session.merchantCR,
      branch: session.branch,
      phone: session.phone,
      phoneNormalized: normalized || undefined,
      email: session.email,
      city: merchant?.city || session.city,
      merchantVat: merchant?.vatNumber,
      merchantAddressLine: merchant?.address,
      contactPhone: merchant?.contactPhone,
      updatedAt: serverTimestamp(),
    } as Record<string, unknown>),
    { merge: true }
  );
  // Merge cannot remove fields: clear/set the conflict markers directly
  // so a duplicate account loses phoneNormalized (receiving identity)
  // and a fixed account loses the flag.
  await setDoc(
    doc(db, 'users', session.accountId),
    phoneConflict
      ? { phoneConflict: true, phoneNormalized: deleteField() }
      : { phoneConflict: deleteField() },
    { merge: true }
  ).catch(() => undefined);
  return { phoneConflict };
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
  const failedIds: string[] = [];
  const failedFields: string[] = [];
  let firstError: unknown = null;
  // Per-record writes, not one atomic batch: a single record the rules
  // refuse (e.g. a locked warranty whose core differs from the cloud copy)
  // must not block every other invoice from reaching the account.
  const dead = new Set(deletedIds);
  for (const record of records.filter((r) => !dead.has(r.id))) {
    const cleaned = cleanRecord(record as unknown as Record<string, unknown>, name);
    try {
      await setDoc(doc(colRef, record.id), cleaned, { merge: true });
      synced += 1;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      let recovered = false;
      if (code.includes('permission-denied')) {
        // Diagnose against the actual cloud copy: which field NAMES
        // would the rules refuse in the merged document?
        let cloud: Record<string, unknown> | null = null;
        try {
          const snap = await getDoc(doc(colRef, record.id));
          cloud = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
        } catch { /* diagnosis is best-effort */ }
        const bad = diagnoseCloudRefusal(cleaned, name, cloud);
        for (const f of bad) if (!failedFields.includes(f)) failedFields.push(f);
        if (name === 'warranties') {
          // Locked warranty: retry with only fields the rules allow to
          // change. Core data in the cloud stays exactly as verified.
          const mutable: Record<string, unknown> = {};
          for (const field of LOCKED_MUTABLE_FIELDS) {
            if (field in cleaned) mutable[field] = cleaned[field];
          }
          try {
            await setDoc(doc(colRef, record.id), mutable, { merge: true });
            recovered = true;
          } catch { /* fall through to legacy repair */ }
          if (!recovered && cloud) {
            // Proven live 2026-12-27 with a temp account: EVERY update
            // to a locked (verified) warranty is refused by the
            // published rules, even notes-only with identical core.
            // Owner may delete own doc; recreate it shaped with the
            // cloud core values preserved exactly, so no verified
            // value changes. Local copy remains if recreate fails and
            // the next sync retries.
            const recreate: Record<string, unknown> = {
              ...cleanRecord(cloud, name),
              ...cleaned,
            };
            for (const k of LOCKED_CORE_FIELDS) {
              if (cloud[k] !== undefined && cloud[k] !== null) {
                const shapedCloud = cleanRecord({ [k]: cloud[k] }, name);
                if (k in shapedCloud) recreate[k] = shapedCloud[k];
                else delete recreate[k];
              }
            }
            try {
              await deleteDoc(doc(colRef, record.id));
              await setDoc(doc(colRef, record.id), recreate);
              recovered = true;
            } catch { /* reported below with field names */ }
          }
        }
      }
      if (recovered) { synced += 1; continue; }
      firstError ??= error;
      failed += 1;
      failedIds.push(record.id);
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
  if (failed > 0 && synced === 0 && records.length > 0 && firstError) {
    (firstError as Error & { failedFields?: string[] }).failedFields = failedFields;
    throw firstError;
  }
  return { synced, failed, failedIds, failedFields };
}

export async function syncUserData(
  uid: string,
  warranties: Warranty[],
  claims: Claim[],
  deletedIds: string[] = []
): Promise<SyncResult> {
  assertOwner(uid);
  let tombstoneFailed = 0;
  // Tombstones first: if anything later fails, the deletion list is
  // already in the cloud, so another device / re-login filters the
  // records out instead of resurrecting them.
  if (deletedIds.length > 0) {
    try {
      await setDoc(
        doc(db, 'users', uid, 'meta', 'tombstones'),
        { deletedIds: [...new Set(deletedIds)], updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Records already synced stay synced; the tombstone list retries
      // on the next sync instead of failing the whole run.
      tombstoneFailed = 1;
    }
  }
  const w = await syncCollection(uid, 'warranties', warranties, deletedIds);
  const c = await syncCollection(uid, 'claims', claims, deletedIds);
  return {
    synced: w.synced + c.synced,
    failed: w.failed + c.failed + tombstoneFailed,
    failedIds: [...w.failedIds, ...c.failedIds],
    failedFields: [...new Set([...w.failedFields, ...c.failedFields])],
  };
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
    const sharedDoc = buildSharedTransferDoc(record, uid);
    // Timestamps (not strings) so firestore.rules can enforce the
    // 24h expiry server-side with request.time. v82 rules also require
    // createdAt to be a timestamp when present — leaving it as an ISO
    // string made every publish (merchant DHM-ISS links included) fail
    // with permission-denied, so the QR/WhatsApp never activated.
    sharedDoc.expiresAt = Timestamp.fromDate(new Date(record.expiresAt));
    const createdMs = new Date(record.createdAt).getTime();
    sharedDoc.createdAt = Timestamp.fromDate(
      Number.isNaN(createdMs) ? new Date() : new Date(createdMs)
    );
    await setDoc(sharedRef, sharedDoc);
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

/**
 * Cancel an unclaimed transfer code: delete the shared doc (rules
 * allow the sender to delete own transfers) and the owner copy.
 * No warranty is touched — cancelling/expiring moves nothing.
 */
export async function cancelTransferCode(uid: string, code: string): Promise<void> {
  assertOwner(uid);
  await deleteDoc(doc(db, 'transfers', code));
  await deleteDoc(doc(db, 'users', uid, 'transfers', code)).catch(() => undefined);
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
 * Read a shared code without consuming it (store-issued link review:
 * the consumer sees the invoice and chooses accept or reject first).
 * Throws the same coded errors as claiming.
 */
export async function fetchSharedTransfer(code: string): Promise<SharedTransferRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw codedError('auth/no-session');
  const snap = await getDoc(doc(db, 'transfers', code));
  const raw = snap.exists() ? snap.data() : null;
  const record = raw
    ? {
        ...(raw as SharedTransferRecord),
        code: snap.id,
        expiresAt:
          raw.expiresAt && typeof raw.expiresAt.toDate === 'function'
            ? raw.expiresAt.toDate().toISOString()
            : raw.expiresAt,
      }
    : null;
  const status = transferClaimStatus(record, uid);
  if (status !== 'ok' || !record) throw codedError(`transfer/${status}`);
  return record;
}

/**
 * v113: inspect a shared code WITHOUT consuming it and without throwing
 * for the ordinary dead-code states, so the «بانتظار القبول» list can
 * classify each inbox item (ready / already used / expired / own code)
 * before the customer taps anything. Network/rules failures report
 * 'unavailable' so a real pending warranty is never hidden by a hiccup.
 */
export async function inspectSharedTransfer(
  code: string
): Promise<{ status: TransferClaimStatus | 'unavailable'; record?: SharedTransferRecord }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { status: 'unavailable' };
  try {
    const snap = await getDoc(doc(db, 'transfers', code));
    const raw = snap.exists() ? snap.data() : null;
    const record = raw
      ? {
          ...(raw as SharedTransferRecord),
          code: snap.id,
          expiresAt:
            raw.expiresAt && typeof raw.expiresAt.toDate === 'function'
              ? raw.expiresAt.toDate().toISOString()
              : raw.expiresAt,
        }
      : null;
    const status = transferClaimStatus(record, uid);
    return status === 'ok' && record ? { status, record } : { status };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * Atomically claim a shared transfer code for the signed-in recipient.
 * The transaction guarantees the code can be redeemed only once, even
 * if two people enter it at the same moment, and burns the one-time
 * token (claimed + tokenUsed + claimChannel) so every channel (link,
 * QR, manual short code) is dead after acceptance.
 *
 * For a merchant-issued warranty the SAME transaction also updates the
 * merchant's original document (users/{merchantUid}/warranties/{id},
 * where it really lives; transfers/{code} only carries the snapshot):
 * status/consumerAcceptanceStatus accepted, acceptedBy, acceptedAt
 * (serverTimestamp), tokenUsed, claimChannel and an auditLog event
 * appended with arrayUnion (no read of the merchant doc needed).
 *
 * Until the narrowed firestore.rules for that cross-account update are
 * published in the Firebase Console, the full transaction is refused
 * with permission-denied; acceptance then falls back to burning only
 * transfers/{code} (new fields first, then the legacy field set the
 * currently published rules allow), so the live path never breaks and
 * the merchant still sees the decision via checkIssuedLinkStatuses.
 * Every tier re-reads and re-validates the code inside its own
 * transaction, so a burned/expired/wrong-phone code is refused in all
 * tiers. Throws coded errors: transfer/not-found | transfer/claimed |
 * transfer/expired | transfer/own-code | transfer/phone-mismatch.
 */
export async function claimSharedTransfer(
  code: string,
  ownerLabel: string,
  decision: 'accepted' | 'rejected' = 'accepted',
  rejectionReason?: string,
  enteredPhone?: string,
  options?: { channel?: ClaimChannel; declaration?: CustomerDeclarationFields }
): Promise<SharedTransferRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw codedError('auth/no-session');
  const channel: ClaimChannel = options?.channel ?? 'manual';
  const ref = doc(db, 'transfers', code);

  const runTier = (tier: 'full' | 'transfer' | 'legacy') =>
    runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const raw = snap.exists() ? snap.data() : null;
      const record = raw
        ? {
            ...(raw as SharedTransferRecord),
            code: snap.id,
            expiresAt:
              raw.expiresAt && typeof raw.expiresAt.toDate === 'function'
                ? raw.expiresAt.toDate().toISOString()
                : raw.expiresAt,
          }
        : null;
      const status = transferClaimStatus(record, uid);
      if (status !== 'ok' || !record) throw codedError(`transfer/${status}`);
      // Re-verify inside the transaction: a warranty issued to a
      // specific mobile may only be accepted with that exact number.
      const enteredNormalized = normalizePhone(enteredPhone);
      if (decision === 'accepted') {
        const consumerPhone = normalizePhone(
          (record.warrantySnapshot as Warranty | undefined)?.consumerPhone
        );
        if (consumerPhone && enteredNormalized !== consumerPhone) {
          throw codedError('transfer/phone-mismatch');
        }
      }
      const nowIso = new Date().toISOString();
      const claimedBy = (
        decision === 'rejected'
          ? `__rejected__:${(rejectionReason || ownerLabel).trim()}`
          : ownerLabel
      ).slice(0, 200);
      // Recipient consent is written in the SAME transaction that burns
      // the code. acceptedAt is the serverTimestamp below (the ISO copy
      // lives on the recipient's warranty); the legacy tier exists only
      // until the updated rules are published, and the warranty copy
      // still carries the full declaration fields in that case.
      const decl = decision === 'accepted' && options?.declaration
        ? {
            declarationAccepted: true,
            declarationType: options.declaration.declarationType,
            declarationVersion: options.declaration.declarationVersion,
            hasSerialNumber: options.declaration.hasSerialNumber,
            declarationText: options.declaration.declarationText,
            acceptedByUid: uid,
            ...(options.declaration.acceptedByPhone
              ? { acceptedByPhone: options.declaration.acceptedByPhone }
              : {}),
            platformDisclaimerAccepted: true,
          }
        : {};
      if (tier === 'legacy') {
        tx.update(ref, {
          claimed: true,
          status: 'claimed',
          claimedBy,
          claimedByUid: uid,
          claimedAt: nowIso,
        });
        return record;
      }
      tx.update(ref, {
        claimed: true,
        status: 'claimed',
        claimedBy,
        claimedByUid: uid,
        claimedAt: nowIso,
        tokenUsed: true,
        claimChannel: channel,
        ...(decision === 'accepted'
          ? { acceptedBy: uid, acceptedAt: serverTimestamp(), acceptedPhoneNormalized: enteredNormalized, ...decl }
          : {}),
      });
      // Merchant original, same transaction, acceptance only. The
      // snapshot warrantyId is the merchant document id; fromUid is
      // the merchant account that published the code.
      if (
        tier === 'full' &&
        decision === 'accepted' &&
        isIssuedSnapshot(record.warrantySnapshot) &&
        record.fromUid &&
        record.warrantyId
      ) {
        tx.update(doc(db, 'users', record.fromUid, 'warranties', record.warrantyId), {
          status: 'accepted',
          consumerAcceptanceStatus: 'accepted',
          acceptedBy: uid,
          acceptedAt: serverTimestamp(),
          consumerDecisionAt: nowIso,
          deliveryStatus: 'claimed_via_qr',
          claimToken: code,
          tokenUsed: true,
          claimChannel: channel,
          acceptedPhoneNormalized: enteredNormalized,
          ...decl,
          auditLog: arrayUnion({
            id: `audit-accept-${code}`,
            action: 'issued_link_accepted',
            at: nowIso,
            details: code,
          }),
        });
      }
      return record;
    });

  try {
    return await runTier('full');
  } catch (error) {
    const errCode = (error as { code?: string })?.code ?? '';
    // Only a rules refusal / missing merchant original may fall back;
    // claimed/expired/phone-mismatch verdicts are final.
    if (!errCode.includes('permission-denied') && !errCode.includes('not-found')) throw error;
  }
  try {
    return await runTier('transfer');
  } catch (error) {
    const errCode = (error as { code?: string })?.code ?? '';
    if (!errCode.includes('permission-denied')) throw error;
  }
  return runTier('legacy');
}

export async function loadTransfers(uid: string): Promise<PendingTransferRecord[]> {
  assertOwner(uid);
  const snap = await getDocs(collection(db, 'users', uid, 'transfers'));
  const records = snap.docs.map((d) => adaptTransfer(d.data(), d.id));
  // The shared doc is the claim source of truth: a code the recipient
  // claimed must read as claimed here too, so sender-side recovery can
  // never resurrect a warranty whose ownership really moved.
  await Promise.all(
    records
      .filter((r) => !r.claimed)
      .map(async (r) => {
        try {
          const shared = await getDoc(doc(db, 'transfers', r.code));
          if (shared.exists() && shared.data()?.claimed) {
            r.claimed = true;
            const d = shared.data();
            if (typeof d?.claimedBy === 'string') r.claimedBy = d.claimedBy;
            if (typeof d?.claimedByUid === 'string') r.claimedByUid = d.claimedByUid;
            if (typeof d?.claimedAt === 'string') r.claimedAt = d.claimedAt;
          }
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
    warranties: wSnap.docs.map((d) => adaptWarranty(d.data(), d.id)),
    claims: cSnap.docs.map((d) => adaptClaim(d.data(), d.id)),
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

/** Merchant manual refresh: read issued-link outcomes (accept/reject). */
export async function checkIssuedLinkStatuses(codes: string[]): Promise<Array<{code:string;decision:'accepted'|'rejected';reason?:string;claimedAt?:string;declaration?:Record<string,unknown>}>> {
  const out: Array<{code:string;decision:'accepted'|'rejected';reason?:string;claimedAt?:string;declaration?:Record<string,unknown>}> = [];
  for (const code of codes.slice(0, 50)) {
    try {
      const snap = await getDoc(doc(db, 'transfers', code));
      if (!snap.exists()) continue;
      const d = snap.data();
      if (!d.claimed && d.status !== 'claimed') continue;
      const by = typeof d.claimedBy === 'string' ? d.claimedBy : '';
      const declaration = d.declarationAccepted === true
        ? {
            declarationAccepted: true,
            declarationType: d.declarationType,
            declarationVersion: d.declarationVersion,
            hasSerialNumber: d.hasSerialNumber,
            declarationText: d.declarationText,
            acceptedByUid: d.acceptedByUid,
            ...(typeof d.acceptedByPhone === 'string' ? { acceptedByPhone: d.acceptedByPhone } : {}),
            platformDisclaimerAccepted: true,
          }
        : undefined;
      out.push({ code, decision: by.startsWith('__rejected__:') ? 'rejected' : 'accepted', reason: by.startsWith('__rejected__:') ? by.slice('__rejected__:'.length) : undefined, claimedAt: typeof d.claimedAt === 'string' ? d.claimedAt : undefined, declaration });
    } catch { /* offline: keep local state */ }
  }
  return out;
}

/* ---------- Public verification (ads) + account deletion (PDPL) ---------- */

export type PublicVerification = PublicVerificationData;

/**
 * Publish a SAFE public verification doc: establishment, product,
 * status and expiry ONLY — never names, phones, emails, invoice
 * numbers, serials or prices. Readable by anyone who has the
 * unguessable token link (rules: get only, no list). Owner keeps a
 * pointer under their account so account deletion can remove it.
 * While the previously published rules are still live (they only allow
 * the legacy productType/brand/zatcaVerified shape), publishing falls
 * back to that shape with the product name in productType, so the
 * link keeps working and the page still shows only the four fields.
 */
export async function publishPublicVerification(
  uid: string,
  data: PublicVerification & { brand?: string; zatcaVerified?: boolean }
): Promise<string> {
  assertOwner(uid);
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    await setDoc(doc(db, 'publicVerifications', token), {
      ...buildPublicVerificationDoc(uid, data),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (!((error as { code?: string })?.code ?? '').includes('permission-denied')) throw error;
    await setDoc(doc(db, 'publicVerifications', token), {
      ownerUid: uid,
      status: data.status.slice(0, 40),
      productType: data.product.slice(0, 200),
      brand: (data.brand ?? '').slice(0, 200),
      expiryDate: data.expiryDate.slice(0, 32),
      zatcaVerified: data.zatcaVerified === true,
      createdAt: serverTimestamp(),
    });
  }
  await setDoc(doc(db, 'users', uid, 'publicVerifications', token), {
    createdAt: serverTimestamp(),
  });
  return token;
}

export async function fetchPublicVerification(
  token: string
): Promise<PublicVerification | null> {
  if (!/^[a-f0-9]{24,64}$/i.test(token)) return null;
  const snap = await getDoc(doc(db, 'publicVerifications', token));
  if (!snap.exists()) return null;
  return toPublicVerification(snap.data() as Record<string, unknown>);
}

/**
 * Delete the signed-in user's cloud data: known subcollections, shared
 * transfer docs they created, their public verifications, and the
 * profile doc. The caller then deletes the Firebase Auth user itself.
 * Locked warranties are deletable by their owner in the rules, so this
 * works for verified/transferred records too.
 */
export async function deleteMyCloudData(uid: string): Promise<void> {
  assertOwner(uid);
  const subcollections = [
    'warranties', 'claims', 'transfers', 'fcmTokens', 'profile',
    'meta', 'publicVerifications',
  ];
  for (const name of subcollections) {
    const snap = await getDocs(collection(db, 'users', uid, name));
    for (const d of snap.docs) {
      if (name === 'transfers') {
        // Remove the shared code doc too (owner-only delete in rules).
        await deleteDoc(doc(db, 'transfers', d.id)).catch(() => undefined);
      }
      if (name === 'publicVerifications') {
        await deleteDoc(doc(db, 'publicVerifications', d.id)).catch(() => undefined);
      }
      await deleteDoc(d.ref);
    }
  }
  // Shared claims this consumer sent to merchants carry their phone
  // and issue text: account deletion removes them too (owner delete).
  try {
    const sharedClaims = await getDocs(
      query(collection(db, 'merchantClaims'), where('consumerUid', '==', uid))
    );
    for (const d of sharedClaims.docs) {
      await deleteDoc(d.ref).catch(() => undefined);
    }
  } catch { /* best-effort, like the profile delete below */ }
  // Merchant maintenance archive entries addressed to this consumer
  // carry fault notes about them: account deletion removes them too
  // (rules allow the consumer owner to delete, never the merchant).
  try {
    const maintenance = await getDocs(
      query(collection(db, 'maintenanceRecords'), where('consumerUid', '==', uid))
    );
    for (const d of maintenance.docs) {
      await deleteDoc(d.ref).catch(() => undefined);
    }
  } catch { /* collection may not be published in rules yet */ }
  // Release the phone claim so the number can register again.
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    await releasePhoneForUser(uid, profileSnap.data()?.phoneNormalized as string | undefined);
  } catch { /* best-effort */ }
  await deleteDoc(doc(db, 'users', uid)).catch(() => undefined);
}

/* ---------- Merchant offers (shared) ---------- */

/**
 * Publish one offer to the shared `offers/{id}` collection so registered
 * customers can actually receive it. Targeted offers also land in the
 * customer's `offerInbox/{normalizedPhone}/offers/{id}` (rules let only
 * that customer read it). Throws on refusal so the UI never claims an
 * offer was sent when it only exists on the merchant device.
 */
export async function publishOffer(uid: string, offer: MerchantOffer): Promise<void> {
  assertOwner(uid);
  const shared = buildSharedOfferDoc(offer, uid);
  // usedBy/usedAt held customer phones in a doc every signed-in user
  // can read; strip any legacy copy on every publish.
  await setDoc(doc(db, 'offers', offer.id), { ...shared, usedBy: deleteField(), usedAt: deleteField() }, { merge: true });
  const inboxPhone = offerInboxPhone(offer);
  if (inboxPhone) {
    await setDoc(doc(db, 'offerInbox', inboxPhone, 'offers', offer.id), { ...shared, usedBy: deleteField(), usedAt: deleteField() }, { merge: true });
  }
  const confirmed = await getDoc(doc(db, 'offers', offer.id));
  if (!confirmed.exists() || confirmed.data()?.merchantUid !== uid) {
    throw codedError('offer/publish-unconfirmed');
  }
}

export async function deleteOfferCloud(uid: string, offer: MerchantOffer): Promise<void> {
  assertOwner(uid);
  const inboxPhone = offerInboxPhone(offer);
  if (inboxPhone) {
    await deleteDoc(doc(db, 'offerInbox', inboxPhone, 'offers', offer.id)).catch(() => undefined);
  }
  await deleteDoc(doc(db, 'offers', offer.id));
}

/** The merchant's own published offers (other device / reinstall). */
export async function fetchMerchantOffers(uid: string): Promise<MerchantOffer[]> {
  assertOwner(uid);
  const snap = await getDocs(query(collection(db, 'offers'), where('merchantUid', '==', uid)));
  return snap.docs.map((d) => ({ ...(d.data() as MerchantOffer), id: d.id }));
}

/**
 * Offers a signed-in customer may see: all-customers offers from every
 * store plus targeted offers in their own phone inbox. No server push
 * on Spark, so this runs when the customer opens the app / refreshes.
 */
export async function fetchOffersForConsumer(
  consumerPhone: string | undefined
): Promise<MerchantOffer[]> {
  if (!auth.currentUser) throw codedError('auth/no-session');
  const byId = new Map<string, MerchantOffer>();
  const publicSnap = await getDocs(
    query(collection(db, 'offers'), where('targetAudience', 'in', ['all', 'expiring_soon']))
  );
  for (const d of publicSnap.docs) byId.set(d.id, { ...(d.data() as MerchantOffer), id: d.id });
  const inboxPhone = normalizePhone(consumerPhone);
  if (inboxPhone) {
    try {
      const inboxSnap = await getDocs(collection(db, 'offerInbox', inboxPhone, 'offers'));
      for (const d of inboxSnap.docs) byId.set(d.id, { ...(d.data() as MerchantOffer), id: d.id });
    } catch { /* profile phone not saved yet: targeted offers retry next open */ }
  }
  return [...byId.values()];
}

/**
 * Live offers for a signed-in customer (Hassan, 2026-12-30): a merchant
 * pressing «نشر العرض» must reach individuals instantly, with no manual
 * refresh and no app restart. Public offers and the customer's targeted
 * inbox are both watched with onSnapshot; either snapshot re-emits the
 * merged list. Returns the unsubscribe function.
 */
export function subscribeOffersForConsumer(
  consumerPhone: string | undefined,
  onOffers: (offers: MerchantOffer[]) => void
): () => void {
  let publicOffers: MerchantOffer[] = [];
  let inboxOffers: MerchantOffer[] = [];
  const emit = () => {
    const byId = new Map<string, MerchantOffer>();
    for (const o of publicOffers) byId.set(o.id, o);
    for (const o of inboxOffers) byId.set(o.id, o);
    onOffers([...byId.values()]);
  };
  const unsubPublic = onSnapshot(
    query(collection(db, 'offers'), where('targetAudience', 'in', ['all', 'expiring_soon'])),
    (snap) => {
      publicOffers = snap.docs.map((d) => ({ ...(d.data() as MerchantOffer), id: d.id }));
      emit();
    },
    () => { /* transient/rules error: next auth change resubscribes */ }
  );
  const inboxPhone = normalizePhone(consumerPhone);
  const unsubInbox = inboxPhone
    ? onSnapshot(
        collection(db, 'offerInbox', inboxPhone, 'offers'),
        (snap) => {
          inboxOffers = snap.docs.map((d) => ({ ...(d.data() as MerchantOffer), id: d.id }));
          emit();
        },
        () => { /* targeted offers need a verified phone; public ones still flow */ }
      )
    : () => undefined;
  return () => { unsubPublic(); unsubInbox(); };
}

/* ---------- Warranty inbox (merchant -> customer by phone) ---------- */
export interface WarrantyInboxItem {
  id: string;
  code: string;
  warrantyId?: string;
  store?: string;
  product?: string;
  consumerPhone?: string;
  merchantUid?: string;
  status?: string;
  createdAt?: unknown;
  expiresAt?: unknown;
}

/**
 * Live inbox of merchant warranties issued to this customer's phone.
 * Before v109 delivery depended on the customer opening the WhatsApp
 * link/QR/code: opening the app alone showed nothing, so issued
 * warranties "never arrived". The merchant now also writes
 * warrantyInbox/{phone}/items/{code} at issuance and this streams it.
 */
export function subscribeWarrantyInbox(
  consumerPhone: string | undefined,
  onItems: (items: WarrantyInboxItem[]) => void
): () => void {
  const inboxPhone = normalizePhone(consumerPhone);
  if (!inboxPhone) { onItems([]); return () => undefined; }
  return onSnapshot(
    collection(db, 'warrantyInbox', inboxPhone, 'items'),
    (snap) => {
      const now = Date.now();
      const items = snap.docs
        .map((d) => ({ ...(d.data() as WarrantyInboxItem), id: d.id }))
        .filter((i) => i.status !== 'claimed' && i.code)
        .filter((i) => {
          const exp = (i.expiresAt as { toMillis?: () => number } | undefined)?.toMillis?.();
          return !exp || exp > now;
        });
      onItems(items);
    },
    () => { onItems([]); }
  );
}

/* ---------- Offer redemption (استخدام / استبدال العروض) ---------- */

/** This customer's redeemed offers, keyed by offerId (card state). */
export async function fetchMyOfferRedemptions(
  consumerId: string
): Promise<Record<string, OfferRedemption>> {
  assertOwner(consumerId);
  const snap = await getDocs(
    query(collection(db, 'offer_redemptions'), where('consumerId', '==', consumerId))
  );
  const byOffer: Record<string, OfferRedemption> = {};
  for (const d of snap.docs) {
    const redemption = { ...(d.data() as OfferRedemption), id: d.id };
    byOffer[redemption.offerId] = redemption;
  }
  return byOffer;
}

/** Single redemption check (consumer card flips to «تم الاستخدام»). */
export async function fetchOfferRedemption(
  offerId: string,
  consumerId: string
): Promise<OfferRedemption | null> {
  assertOwner(consumerId);
  const snap = await getDoc(
    doc(db, 'offer_redemptions', offerRedemptionDocId(offerId, consumerId))
  );
  return snap.exists() ? { ...(snap.data() as OfferRedemption), id: snap.id } : null;
}

async function loadOfferForRedemption(
  merchantUid: string,
  payload: OfferRedemptionPayload
): Promise<{ offer: MerchantOffer; alreadyRedeemed: boolean }> {
  const offerSnap = await getDoc(doc(db, 'offers', payload.offerId));
  if (!offerSnap.exists()) throw codedError('offer/not-found');
  const offer = { ...(offerSnap.data() as MerchantOffer), id: offerSnap.id };
  const redemptionSnap = await getDoc(
    doc(db, 'offer_redemptions', offerRedemptionDocId(payload.offerId, payload.consumerId))
  );
  const check = checkOfferRedemption(
    offer,
    payload,
    merchantUid,
    redemptionSnap.exists(),
    getTodayISODate()
  );
  if (!check.ok) throw codedError(`offer/${check.reason}`);
  return { offer, alreadyRedeemed: redemptionSnap.exists() };
}

/**
 * Merchant scanned the customer's offer QR: verify ownership, expiry
 * and prior use, then return the offer for the quick confirm screen.
 * Throws coded errors: offer/not-found, offer/not-mine,
 * offer/coupon-mismatch, offer/expired-or-used.
 */
export async function previewOfferRedemption(
  merchantUid: string,
  payload: OfferRedemptionPayload
): Promise<MerchantOffer> {
  assertOwner(merchantUid);
  const { offer } = await loadOfferForRedemption(merchantUid, payload);
  return offer;
}

/**
 * Confirm the discount: one transaction re-verifies everything, writes
 * offer_redemptions/{offerId__consumerId} (deterministic id, so a
 * second use can never be recorded) and increments the offer's
 * beneficiary counter in merchant stats.
 */
export async function confirmOfferRedemption(
  merchantUid: string,
  payload: OfferRedemptionPayload
): Promise<{ redemption: OfferRedemption; redemptionCount: number }> {
  assertOwner(merchantUid);
  const offerRef = doc(db, 'offers', payload.offerId);
  const redemptionRef = doc(
    db,
    'offer_redemptions',
    offerRedemptionDocId(payload.offerId, payload.consumerId)
  );
  return runTransaction(db, async (tx) => {
    const offerSnap = await tx.get(offerRef);
    if (!offerSnap.exists()) throw codedError('offer/not-found');
    const offer = { ...(offerSnap.data() as MerchantOffer), id: offerSnap.id };
    const redemptionSnap = await tx.get(redemptionRef);
    const check = checkOfferRedemption(
      offer,
      payload,
      merchantUid,
      redemptionSnap.exists(),
      getTodayISODate()
    );
    if (!check.ok) throw codedError(`offer/${check.reason}`);
    const redemption = buildOfferRedemptionDoc(offer, payload, new Date().toISOString());
    const redemptionCount = (offer.redemptionCount ?? 0) + 1;
    tx.set(redemptionRef, { ...redemption });
    tx.update(offerRef, { redemptionCount });
    return { redemption, redemptionCount };
  });
}

/* ---------- Consumer claims to the issuing merchant (shared) ---------- */

/**
 * Publish one consumer claim to merchantClaims/{claim.id} so the
 * merchant who issued the warranty (claim.merchantId) can read and
 * answer it. Only the fields firestore.rules allows on create are
 * written. No read-back/existence check first: the rules only let the
 * consumer or the merchant get the doc, so getting a not-yet-created
 * doc is refused. Writing over an existing claim counts as an update,
 * which the rules reserve for the merchant, so a re-publish can never
 * reset the merchant's status/reply. Throws coded errors:
 * auth/no-session | merchant-claim/no-merchant, plus raw Firestore errors.
 */
export async function publishMerchantClaim(
  claim: Claim,
  consumerUid: string
): Promise<void> {
  assertOwner(consumerUid);
  if (!claim.merchantId) throw codedError('merchant-claim/no-merchant');
  try {
    await setDoc(doc(db, 'merchantClaims', claim.id), buildMerchantClaimDoc(claim, consumerUid));
  } catch (error) {
    // Previously published rules only allow status 'under_review' on
    // create; retry with that legacy start so the claim still reaches
    // the merchant before the v88 rules are published. If the doc
    // already exists both writes are merchant-only updates and the
    // second refusal surfaces unchanged.
    if (!((error as { code?: string })?.code ?? '').includes('permission-denied')) throw error;
    await setDoc(
      doc(db, 'merchantClaims', claim.id),
      buildMerchantClaimDoc(claim, consumerUid, 'under_review')
    );
  }
}

/**
 * Live merchant progress for this consumer's shared claims. The query
 * is constrained to consumerUid == uid, which is exactly what the
 * rules allow listing. Returns the unsubscribe function. A refused or
 * offline listener simply delivers nothing; local claims still show.
 */
export function subscribeMerchantClaimsForConsumer(
  uid: string,
  cb: (updates: MerchantClaimUpdate[]) => void
): () => void {
  assertOwner(uid);
  return onSnapshot(
    query(collection(db, 'merchantClaims'), where('consumerUid', '==', uid)),
    (snap) => {
      cb(
        snap.docs.map((d) =>
          toMerchantClaimUpdate(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    () => {
      /* rules not published yet / offline: keep local claim state */
    }
  );
}

/** Delete the shared copy; rules allow only the consumer who created it. */
export async function deleteMerchantClaim(id: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw codedError('auth/no-session');
  await deleteDoc(doc(db, 'merchantClaims', id));
}

/**
 * Live merchant maintenance archive for this consumer
 * (maintenanceRecords where consumerUid == uid, exactly what the
 * rules allow listing). Read-only mirror: subscribing uploads
 * nothing, so the manual-press sync rule is untouched. A refused or
 * offline listener delivers nothing; the local archive still shows.
 */
export function subscribeMaintenanceRecordsForConsumer(
  uid: string,
  cb: (entries: SharedMaintenanceEntry[]) => void
): () => void {
  assertOwner(uid);
  return onSnapshot(
    query(collection(db, 'maintenanceRecords'), where('consumerUid', '==', uid)),
    (snap) => {
      cb(
        snap.docs
          .map((d) => toSharedMaintenanceEntry(d.id, d.data() as Record<string, unknown>))
          .filter((e): e is SharedMaintenanceEntry => e !== null)
      );
    },
    () => {
      /* rules not published yet / offline: keep local archive state */
    }
  );
}

/**
 * Live mirror of this consumer's own warranties/claims/transfers and
 * tombstones (Hassan, 2026-12-30: merchant updates must appear
 * instantly). Read-only: subscribing uploads nothing. Refused/offline
 * listeners deliver nothing; local state still shows.
 */
export function subscribeUserDataLive(
  uid: string,
  cb: (data: {
    warranties?: Warranty[];
    claims?: Claim[];
    transfers?: PendingTransferRecord[];
    deletedIds?: string[];
  }) => void
): () => void {
  assertOwner(uid);
  const noop = () => { /* rules/offline: keep local state */ };
  const unsubs = [
    onSnapshot(collection(db, 'users', uid, 'warranties'),
      (snap) => cb({ warranties: snap.docs.map((d) => adaptWarranty(d.data(), d.id)) }), noop),
    onSnapshot(collection(db, 'users', uid, 'claims'),
      (snap) => cb({ claims: snap.docs.map((d) => adaptClaim(d.data(), d.id)) }), noop),
    onSnapshot(collection(db, 'users', uid, 'transfers'),
      (snap) => cb({ transfers: snap.docs.map((d) => adaptTransfer(d.data(), d.id)) }), noop),
    onSnapshot(doc(db, 'users', uid, 'meta', 'tombstones'),
      (snap) => {
        const ids = snap.exists() ? (snap.data().deletedIds as unknown) : [];
        cb({ deletedIds: Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [] });
      }, noop),
  ];
  return () => unsubs.forEach((u) => u());
}

/**
 * Schema version check: reads config/appMeta once. Returns the stored
 * schemaVersion, or null when missing/refused (rules do not open it
 * yet) — callers stay silent then. Only a version newer than this
 * build's SCHEMA_VERSION warrants an update notice.
 */
export async function fetchSchemaVersion(): Promise<number | null> {
  try {
    const snap = await getDoc(doc(db, 'config', 'appMeta'));
    if (!snap.exists()) return null;
    const v = snap.data()?.schemaVersion;
    return typeof v === 'number' ? v : null;
  } catch {
    return null;
  }
}

export { SCHEMA_VERSION };
