import { describe, expect, it } from 'bun:test';
import {
  CODE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  applyConsent,
  canRecoverByEmail,
  contactView,
  emptyContact,
  startEmailVerification,
  verifyEmailCode,
  type FamilyContact,
} from './familyContact';

const verified: FamilyContact = { ...emptyContact, email: 'user@example.com' };
const withPending = (attempts = 0, expiresAtMs = 1000 + CODE_TTL_MS): FamilyContact => ({
  ...emptyContact,
  pending: { codeHash: 'h1', expiresAtMs, attempts },
});

describe('core: familyContact', () => {
  describe('contactView', () => {
    it('should show an empty contact as unverified with both consents off', () => {
      expect(contactView(emptyContact)).toEqual({
        email: null,
        verified: false,
        recoveryOptIn: false,
        newsOptIn: false,
      });
    });

    it('should never expose a pending code', () => {
      expect(Object.keys(contactView(withPending())).sort()).toEqual([
        'email',
        'newsOptIn',
        'recoveryOptIn',
        'verified',
      ]);
    });
  });

  describe('startEmailVerification', () => {
    it('should store a code that expires after the TTL and keep the verified address', () => {
      const result = startEmailVerification(verified, { codeHash: 'h', nowMs: 5000 });
      expect(result).toEqual({
        ok: true,
        contact: { ...verified, pending: { codeHash: 'h', expiresAtMs: 5000 + CODE_TTL_MS, attempts: 0 } },
      });
    });

    it('should refuse a second code inside the cooldown and allow one after it', () => {
      const first = startEmailVerification(emptyContact, { codeHash: 'a', nowMs: 1000 });
      if (!first.ok) throw new Error('first send must succeed');
      expect(
        startEmailVerification(first.contact, { codeHash: 'b', nowMs: 1000 + RESEND_COOLDOWN_MS - 1 }),
      ).toEqual({ ok: false, reason: 'too-soon' });
      const later = startEmailVerification(first.contact, {
        codeHash: 'b',
        nowMs: 1000 + RESEND_COOLDOWN_MS,
      });
      expect(later.ok && later.contact.pending?.codeHash).toBe('b');
    });
  });

  describe('verifyEmailCode', () => {
    const input = { email: 'user@example.com', codeHash: 'h1', nowMs: 2000 };

    it('should verify the address, clear the pending code and leave consents off', () => {
      const result = verifyEmailCode(withPending(1), input);
      expect(result).toEqual({ ok: true, contact: { ...emptyContact, email: 'user@example.com' } });
    });

    it('should report no code when none was sent', () => {
      expect(verifyEmailCode(emptyContact, input)).toEqual({ ok: false, reason: 'no-code' });
    });

    it('should reject a wrong code', () => {
      expect(verifyEmailCode(withPending(), { ...input, codeHash: 'other' })).toEqual({
        ok: false,
        reason: 'wrong',
      });
    });

    it('should reject an expired code at the expiry instant', () => {
      expect(verifyEmailCode(withPending(), { ...input, nowMs: 1000 + CODE_TTL_MS })).toEqual({
        ok: false,
        reason: 'expired',
      });
      expect(verifyEmailCode(withPending(), { ...input, nowMs: 1000 + CODE_TTL_MS - 1 }).ok).toBe(true);
    });

    it('should reject the right code once the attempts are used up', () => {
      expect(verifyEmailCode(withPending(MAX_CODE_ATTEMPTS), input).ok).toBe(true);
      expect(verifyEmailCode(withPending(MAX_CODE_ATTEMPTS + 1), input)).toEqual({
        ok: false,
        reason: 'wrong',
      });
    });

    it('should switch both consents off, with the time, when the address changes', () => {
      const old: FamilyContact = {
        ...verified,
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 10,
        newsOptIn: false,
        newsOptInChangedAtMs: 20,
        pending: { codeHash: 'h1', expiresAtMs: 1000 + CODE_TTL_MS, attempts: 1 },
      };
      const result = verifyEmailCode(old, { ...input, email: 'new@example.com' });
      expect(result).toEqual({
        ok: true,
        contact: {
          email: 'new@example.com',
          recoveryOptIn: false,
          recoveryOptInChangedAtMs: 2000,
          newsOptIn: false,
          newsOptInChangedAtMs: 20,
          pending: null,
        },
      });
    });

    it('should keep consents when the same address is verified again', () => {
      const old: FamilyContact = {
        ...verified,
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 10,
        pending: { codeHash: 'h1', expiresAtMs: 1000 + CODE_TTL_MS, attempts: 0 },
      };
      const result = verifyEmailCode(old, input);
      expect(result.ok && result.contact.recoveryOptIn).toBe(true);
    });
  });

  describe('applyConsent', () => {
    it('should refuse when there is no verified address', () => {
      expect(applyConsent(emptyContact, { recoveryOptIn: true }, 1)).toBeNull();
      expect(applyConsent(withPending(), { newsOptIn: true }, 1)).toBeNull();
    });

    it('should change the two consents independently and stamp only the one that moved', () => {
      const first = applyConsent(verified, { recoveryOptIn: true }, 100);
      expect(first).toMatchObject({
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 100,
        newsOptIn: false,
        newsOptInChangedAtMs: null,
      });
      const second = applyConsent(first ?? verified, { newsOptIn: true }, 200);
      expect(second).toMatchObject({
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 100,
        newsOptIn: true,
        newsOptInChangedAtMs: 200,
      });
    });

    it('should not move a timestamp when the value is unchanged', () => {
      const ticked = applyConsent(verified, { newsOptIn: true }, 100);
      const again = applyConsent(ticked ?? verified, { newsOptIn: true, recoveryOptIn: false }, 300);
      expect(again).toMatchObject({ newsOptInChangedAtMs: 100, recoveryOptInChangedAtMs: null });
    });
  });

  describe('canRecoverByEmail', () => {
    it('should need a verified address and the recovery box', () => {
      expect(canRecoverByEmail(emptyContact)).toBe(false);
      expect(canRecoverByEmail(verified)).toBe(false);
      expect(canRecoverByEmail({ ...verified, recoveryOptIn: true })).toBe(true);
      expect(canRecoverByEmail({ ...verified, newsOptIn: true })).toBe(false);
      expect(canRecoverByEmail({ ...emptyContact, recoveryOptIn: true })).toBe(false);
    });
  });
});
