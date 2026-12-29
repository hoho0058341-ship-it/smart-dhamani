import { normalizeSaudiPhone } from './phoneAuth';

/** Unified phone format for every acceptance comparison: +9665XXXXXXXX or ''. */
export function normalizePhone(value?: string | null): string {
  return normalizeSaudiPhone(value || '');
}

export const PHONE_MISMATCH_AR =
  'رقم الجوال غير مطابق للرقم المسجّل لهذا الضمان أو لحسابك، لا يمكن إتمام القبول.';
export const PHONE_MISMATCH_EN =
  'This mobile does not match the number registered for this warranty or your account. Acceptance cannot be completed.';

/**
 * Strict acceptance check: the entered number must match the warranty's
 * registered recipient (when one is set) and the signed-in account's
 * number (when the account has one), after normalization.
 */
export function validateAcceptPhone(input: {
  entered?: string | null;
  consumerPhone?: string | null;
  accountPhone?: string | null;
}): { ok: boolean; entered: string } {
  const entered = normalizePhone(input.entered);
  if (!entered) return { ok: false, entered };
  const consumer = normalizePhone(input.consumerPhone);
  if (consumer && entered !== consumer) return { ok: false, entered };
  const account = normalizePhone(input.accountPhone);
  if (account && entered !== account) return { ok: false, entered };
  return { ok: true, entered };
}
