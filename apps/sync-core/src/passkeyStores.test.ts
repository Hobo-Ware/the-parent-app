import { describe, expect, test } from 'bun:test';
import { createD1Store } from './d1Store';
import { fakeD1 } from './fakeD1';
import { createMemoryStore } from './memoryStore';
import { createSqliteStore } from './sqliteStore';
import { type FamilyStore, type StoredPasskey } from './store';

const stores: ReadonlyArray<[string, () => FamilyStore]> = [
  ['memory', createMemoryStore],
  ['sqlite', () => createSqliteStore(':memory:')],
  ['d1', () => createD1Store(fakeD1())],
];

const passkey = (credentialId: string, createdAtMs: number, familyId = 'f'): StoredPasskey => ({
  credentialId,
  familyId,
  publicKey: `pk-${credentialId}`,
  counter: 0,
  transports: ['internal', 'hybrid'],
  vault: `v1.${credentialId}`,
  createdAtMs,
});

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store passkeys`, () => {
    test('should round-trip a passkey and find it by credential id', async () => {
      const store = make();
      await store.addPasskey(passkey('a', 1));
      expect(await store.findPasskey('a')).toEqual(passkey('a', 1));
      expect(await store.findPasskey('missing')).toBeNull();
    });

    test('should list only one family passkeys, oldest first', async () => {
      const store = make();
      await store.addPasskey(passkey('b', 2));
      await store.addPasskey(passkey('a', 1));
      await store.addPasskey(passkey('x', 3, 'other'));
      expect(await store.listPasskeyIds('f')).toEqual(['a', 'b']);
    });

    test('should refuse a second passkey with the same credential id', async () => {
      const store = make();
      await store.addPasskey(passkey('a', 1));
      expect(store.addPasskey(passkey('a', 2, 'other'))).rejects.toThrow();
    });

    test('should update the signature counter', async () => {
      const store = make();
      await store.addPasskey(passkey('a', 1));
      await store.updatePasskeyCounter('a', 7);
      expect((await store.findPasskey('a'))?.counter).toBe(7);
    });
  });
}
