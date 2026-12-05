import { describe, expect, test } from 'bun:test';
import { createD1Store } from './d1Store';
import { fakeD1 } from './fakeD1';
import { createMemoryStore } from './memoryStore';
import { createSqliteStore } from './sqliteStore';
import { type FamilyStore, type StoredVault } from './store';

const stores: ReadonlyArray<[string, () => FamilyStore]> = [
  ['memory', createMemoryStore],
  ['sqlite', () => createSqliteStore(':memory:')],
  ['d1', () => createD1Store(fakeD1())],
];

const vault = (familyId: string, credentialId: string, createdAtMs: number): StoredVault => ({
  familyId,
  credentialId,
  vault: `v1.${familyId}-${credentialId}`,
  createdAtMs,
});

async function seedFamily(store: FamilyStore, id: string, ownerUserId: string | null) {
  await store.createFamily({ id, ownerToken: `owner-${id}`, ownerUserId });
  await store.addDevice({ familyId: id, token: `dev-${id}`, revoked: false });
  await store.markDeviceSeen({ familyId: id, token: `dev-${id}`, deviceId: `d-${id}`, day: '2026-12-01' });
  await store.putBundle(id, {
    bundle: { version: 1, familyId: id, issuedAtMs: 0, entries: [] },
    signature: 'sig',
  });
  await store.createRequest({
    familyId: id,
    deviceToken: `dev-${id}`,
    request: { id: `r-${id}`, target: 'video', refId: 'v', title: 't', status: 'pending', createdAtMs: 1 },
  });
  await store.addPushSubscription({
    familyId: id,
    endpoint: `https://p/${id}`,
    p256dh: 'k',
    auth: 'a',
    createdAtMs: 1,
  });
  await store.addWatchTime({
    familyId: id,
    entries: [{ day: '2026-12-01', channelId: 'c', channelTitle: 'C', seconds: 60 }],
    keepFromDay: '2026-11-01',
  });
  await store.putVault(vault(id, 'cred', 1));
}

async function hasData(store: FamilyStore, id: string) {
  return {
    family: (await store.getFamily(id)) !== null,
    device: (await store.findDevice(id, `dev-${id}`)) !== null,
    devices: (await store.listDevices(id)).length,
    bundle: (await store.getBundle(id)) !== null,
    requests: (await store.listRequests(id)).length,
    push: (await store.listPushSubscriptions(id)).length,
    watchTime: (await store.listWatchTime(id, '2026-11-01')).length,
  };
}

const gone = {
  family: false,
  device: false,
  devices: 0,
  bundle: false,
  requests: 0,
  push: 0,
  watchTime: 0,
};

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store family owner`, () => {
    test('should create a family without an owner by default', async () => {
      const store = make();
      await store.createFamily({ id: 'f', ownerToken: 'owner' });
      expect((await store.getFamily('f'))?.ownerUserId ?? null).toBeNull();
    });

    test('should claim an unowned family once and never move it to another user', async () => {
      const store = make();
      await store.createFamily({ id: 'f', ownerToken: 'owner' });
      await store.claimFamily('f', 'alice');
      await store.claimFamily('f', 'bob');
      expect((await store.getFamily('f'))?.ownerUserId).toBe('alice');
    });

    test('should round-trip a vault and replace it for the same credential', async () => {
      const store = make();
      await store.createFamily({ id: 'f', ownerToken: 'o', ownerUserId: 'alice' });
      await store.putVault(vault('f', 'a', 1));
      await store.putVault({ ...vault('f', 'a', 9), vault: 'v1.newer' });
      expect(await store.listVaultsForUser('alice')).toEqual([{ ...vault('f', 'a', 1), vault: 'v1.newer' }]);
    });

    test('should list vaults oldest first, only for the families the user owns', async () => {
      const store = make();
      await store.createFamily({ id: 'f1', ownerToken: 'o', ownerUserId: 'alice' });
      await store.createFamily({ id: 'f2', ownerToken: 'o', ownerUserId: 'alice' });
      await store.createFamily({ id: 'g', ownerToken: 'o', ownerUserId: 'bob' });
      await store.createFamily({ id: 'u', ownerToken: 'o' });
      await store.putVault(vault('f2', 'b', 2));
      await store.putVault(vault('f1', 'a', 1));
      await store.putVault(vault('g', 'c', 3));
      await store.putVault(vault('u', 'd', 4));
      expect(await store.listVaultsForUser('alice')).toEqual([vault('f1', 'a', 1), vault('f2', 'b', 2)]);
      expect(await store.listVaultsForUser('bob')).toEqual([vault('g', 'c', 3)]);
      expect(await store.listVaultsForUser('nobody')).toEqual([]);
    });

    test('should delete every family the user owns with all of its data and nothing else', async () => {
      const store = make();
      await seedFamily(store, 'a1', 'alice');
      await seedFamily(store, 'a2', 'alice');
      await seedFamily(store, 'b1', 'bob');
      await seedFamily(store, 'u1', null);
      const before = await hasData(store, 'b1');
      expect(before.family && before.bundle && before.requests === 1).toBe(true);

      await store.deleteFamiliesOwnedBy('alice');

      expect(await hasData(store, 'a1')).toEqual(gone);
      expect(await hasData(store, 'a2')).toEqual(gone);
      expect(await store.listVaultsForUser('alice')).toEqual([]);
      expect(await hasData(store, 'b1')).toEqual(before);
      expect(await hasData(store, 'u1')).toEqual(before);
      expect(await store.listVaultsForUser('bob')).toEqual([vault('b1', 'cred', 1)]);
    });

    test('should accept a user that owns nothing', async () => {
      const store = make();
      await seedFamily(store, 'b1', 'bob');
      await store.deleteFamiliesOwnedBy('nobody');
      expect((await store.getFamily('b1'))?.ownerUserId).toBe('bob');
    });
  });
}

describe('sync-core: d1 store legacy passkeys', () => {
  test('should delete the old passkey rows of a deleted family and keep the others', async () => {
    const db = fakeD1();
    const store = createD1Store(db);
    await store.createFamily({ id: 'a', ownerToken: 'o', ownerUserId: 'alice' });
    await store.createFamily({ id: 'b', ownerToken: 'o', ownerUserId: 'bob' });
    for (const familyId of ['a', 'b']) {
      await db
        .prepare(
          'INSERT INTO passkeys (credential_id, family_id, public_key, counter, transports, vault, created_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(`cred-${familyId}`, familyId, 'pk', 0, '[]', 'v1.x', 1)
        .run();
    }

    await store.deleteFamiliesOwnedBy('alice');

    const left = await db
      .prepare('SELECT family_id FROM passkeys')
      .all<{ family_id: string }>();
    expect(left.results).toEqual([{ family_id: 'b' }]);
  });
});
