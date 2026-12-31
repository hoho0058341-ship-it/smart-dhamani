import { normalizePhone } from './acceptPhone';

/**
 * One phone number = one account (Hassan, 2026-12-31). The registry doc
 * phoneRegistry/{+9665XXXXXXXX} holds { uid, phone } and is claimed in a
 * transaction when a profile phone is saved. First account to claim a
 * number owns it; a second account with the same number is refused and
 * cannot use it to receive merchant warranties or targeted offers until
 * it changes the number. No data is ever deleted for legacy duplicates.
 */
export const PHONE_TAKEN_AR =
  'هذا الرقم مرتبط بحساب آخر، سجّل دخولك بالإيميل الأصلي أو استخدم رقماً آخر';
export const PHONE_TAKEN_EN =
  'This number is linked to another account. Sign in with the original email or use a different number.';

export type PhoneClaimDecision = 'claim' | 'own' | 'conflict' | 'none';

/** Pure decision used by the transaction and unit tests. */
export function decidePhoneClaim(
  existingUid: string | undefined | null,
  uid: string,
  phone: string | undefined | null
): PhoneClaimDecision {
  if (!normalizePhone(phone)) return 'none';
  if (!existingUid) return 'claim';
  return existingUid === uid ? 'own' : 'conflict';
}

/** Registry document id: always the normalized +966 form. */
export function phoneRegistryId(phone: string | undefined | null): string {
  return normalizePhone(phone);
}

export function buildPhoneRegistryDoc(uid: string, phone: string) {
  const normalized = normalizePhone(phone);
  return { uid, phone: normalized };
}

/** Whether this account may receive by this phone (owner of the claim). */
export function canReceiveByPhone(
  existingUid: string | undefined | null,
  uid: string
): boolean {
  return !!existingUid && existingUid === uid;
}
