import { describe, expect, test } from 'bun:test';
import { type FamilyContact, emptyContact } from '@the-parent-app/core/familyContact';
import { createD1Store } from './d1Store';
import { fakeD1 } from './fakeD1';
import { createMemoryStore } from './memoryStore';
import { createSqliteStore } from './sqliteStore';
import { type FamilyStore } from './store';

const stores: ReadonlyArray<[string, () => FamilyStore]> = [
  ['memory', createMemoryStore],
  ['sqlite', () => createSqliteStore(':memory:')],
  ['d1', () => createD1Store(fakeD1())],
];

const pending: FamilyContact = {
  ...emptyContact,
  pending: { codeHash: 'h', expiresAtMs: 1000, attempts: 0 },
};
const verified: FamilyContact = {
  email: 'user@example.com',
  recoveryOptIn: true,
  recoveryOptInChangedAtMs: 5,
  newsOptIn: false,
  newsOptInChangedAtMs: null,
  pending: null,
};

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store family contact`, () => {
    test('should round-trip a contact and keep families apart', async () => {
      const store = make();
      await store.putFamilyContact('f', verified);
      await store.putFamilyContact('g', pending);
      expect(await store.getFamilyContact('f')).toEqual(verified);
      expect(await store.getFamilyContact('g')).toEqual(pending);
      expect(await store.getFamilyContact('none')).toBeNull();
    });

    test('should delete only the one family contact', async () => {
      const store = make();
      await store.putFamilyContact('f', verified);
      await store.putFamilyContact('g', verified);
      await store.deleteFamilyContact('f');
      expect(await store.getFamilyContact('f')).toBeNull();
      expect(await store.getFamilyContact('g')).toEqual(verified);
    });

    test('should count each attempt and stop handing out attempts at the cap', async () => {
      const store = make();
      await store.putFamilyContact('f', pending);
      const counts: Array<number | undefined> = [];
      for (let i = 0; i < 4; i++) {
        counts.push((await store.claimCodeAttempt({ familyId: 'f', maxAttempts: 3 }))?.pending?.attempts);
      }
      expect(counts).toEqual([1, 2, 3, undefined]);
      expect((await store.getFamilyContact('f'))?.pending?.attempts).toBe(3);
    });

    test('should give no attempt when there is no pending code', async () => {
      const store = make();
      await store.putFamilyContact('f', verified);
      expect(await store.claimCodeAttempt({ familyId: 'f', maxAttempts: 5 })).toBeNull();
      expect(await store.claimCodeAttempt({ familyId: 'none', maxAttempts: 5 })).toBeNull();
    });

    test('should drop expired codes, keep verified emails and delete rows left empty', async () => {
      const store = make();
      await store.putFamilyContact('only-code', pending);
      await store.putFamilyContact('with-email', { ...verified, pending: pending.pending });
      await store.putFamilyContact('fresh', {
        ...emptyContact,
        pending: { codeHash: 'h', expiresAtMs: 5000, attempts: 0 },
      });
      await store.pruneFamilyContacts(1000);
      expect(await store.getFamilyContact('only-code')).toBeNull();
      expect(await store.getFamilyContact('with-email')).toEqual(verified);
      expect((await store.getFamilyContact('fresh'))?.pending?.expiresAtMs).toBe(5000);
    });
  });
}
