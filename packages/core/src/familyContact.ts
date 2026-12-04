/**
 * A family's optional contact email. The address is stored only after the parent
 * proves they own it with a 6-digit code; until then only a hash of the pending
 * code is kept. Recovery and news are separate consents, each with the time it
 * last changed.
 */
export const CODE_TTL_MS = 10 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

export interface PendingEmailCode {
  readonly codeHash: string;
  readonly expiresAtMs: number;
  readonly attempts: number;
}

export interface FamilyContact {
  /** The verified address; null until a code has been confirmed. */
  readonly email: string | null;
  readonly recoveryOptIn: boolean;
  readonly recoveryOptInChangedAtMs: number | null;
  readonly newsOptIn: boolean;
  readonly newsOptInChangedAtMs: number | null;
  readonly pending: PendingEmailCode | null;
}

export interface FamilyContactView {
  readonly email: string | null;
  readonly verified: boolean;
  readonly recoveryOptIn: boolean;
  readonly newsOptIn: boolean;
}

export interface ConsentPatch {
  readonly recoveryOptIn?: boolean;
  readonly newsOptIn?: boolean;
}

export type CodeStartResult =
  | { readonly ok: true; readonly contact: FamilyContact }
  | { readonly ok: false; readonly reason: 'too-soon' };

export type CodeCheckResult =
  | { readonly ok: true; readonly contact: FamilyContact }
  | { readonly ok: false; readonly reason: 'no-code' | 'expired' | 'wrong' };

export const emptyContact: FamilyContact = {
  email: null,
  recoveryOptIn: false,
  recoveryOptInChangedAtMs: null,
  newsOptIn: false,
  newsOptInChangedAtMs: null,
  pending: null,
};

export const isVerified = (contact: FamilyContact) => contact.email !== null;

export const contactView = (contact: FamilyContact): FamilyContactView => ({
  email: contact.email,
  verified: isVerified(contact),
  recoveryOptIn: contact.recoveryOptIn,
  newsOptIn: contact.newsOptIn,
});

/** Email can bring a parent back only when the address is verified and they ticked the recovery box. */
export const canRecoverByEmail = (contact: FamilyContact) =>
  isVerified(contact) && contact.recoveryOptIn;

export function startEmailVerification(
  contact: FamilyContact,
  input: { codeHash: string; nowMs: number },
): CodeStartResult {
  const sentAtMs = contact.pending ? contact.pending.expiresAtMs - CODE_TTL_MS : null;
  if (sentAtMs !== null && input.nowMs < sentAtMs + RESEND_COOLDOWN_MS) {
    return { ok: false, reason: 'too-soon' };
  }
  const pending = { codeHash: input.codeHash, expiresAtMs: input.nowMs + CODE_TTL_MS, attempts: 0 };
  return { ok: true, contact: { ...contact, pending } };
}

/** Null when there is no verified address to consent for. A timestamp moves only when its value does. */
export function applyConsent(
  contact: FamilyContact,
  patch: ConsentPatch,
  nowMs: number,
): FamilyContact | null {
  if (!isVerified(contact)) return null;
  const recoveryChanged =
    patch.recoveryOptIn !== undefined && patch.recoveryOptIn !== contact.recoveryOptIn;
  const newsChanged = patch.newsOptIn !== undefined && patch.newsOptIn !== contact.newsOptIn;
  return {
    ...contact,
    recoveryOptIn: recoveryChanged ? (patch.recoveryOptIn ?? false) : contact.recoveryOptIn,
    recoveryOptInChangedAtMs: recoveryChanged ? nowMs : contact.recoveryOptInChangedAtMs,
    newsOptIn: newsChanged ? (patch.newsOptIn ?? false) : contact.newsOptIn,
    newsOptInChangedAtMs: newsChanged ? nowMs : contact.newsOptInChangedAtMs,
  };
}

/** Checks a code whose attempt has already been counted. A new address starts with both consents off. */
export function verifyEmailCode(
  contact: FamilyContact,
  input: { email: string; codeHash: string; nowMs: number },
): CodeCheckResult {
  const { pending } = contact;
  if (!pending) return { ok: false, reason: 'no-code' };
  if (input.nowMs >= pending.expiresAtMs) return { ok: false, reason: 'expired' };
  if (pending.attempts > MAX_CODE_ATTEMPTS || pending.codeHash !== input.codeHash) {
    return { ok: false, reason: 'wrong' };
  }
  const replaced = contact.email !== null && contact.email !== input.email;
  const consents = replaced
    ? applyConsent(contact, { recoveryOptIn: false, newsOptIn: false }, input.nowMs)
    : contact;
  return { ok: true, contact: { ...(consents ?? contact), email: input.email, pending: null } };
}
