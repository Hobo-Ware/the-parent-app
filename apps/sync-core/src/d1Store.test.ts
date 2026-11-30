import { describe, expect, test } from 'bun:test';
import { type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';
import { createD1Store } from './d1Store';
import { fakeD1 } from './fakeD1';

const signed: SignedBundleMessage = {
  bundle: { version: 1, familyId: 'f', issuedAtMs: 0, entries: [] },
  signature: 'sig',
};

describe('sync-core: d1 store', () => {
  test('families, devices, and bundles round-trip', async () => {
    const store = createD1Store(fakeD1());

    await store.createFamily({ id: 'f', ownerToken: 'owner' });
    expect((await store.getFamily('f'))?.ownerToken).toBe('owner');
    expect(await store.getFamily('missing')).toBeNull();

    await store.addDevice({ familyId: 'f', token: 't', revoked: false });
    expect((await store.findDevice('f', 't'))?.revoked).toBe(false);
    await store.markDeviceSeen({ familyId: 'f', token: 't', deviceId: 'd', day: '2026-11-30' });
    await store.revokeDeviceById('f', 'd');
    expect((await store.findDevice('f', 't'))?.revoked).toBe(true);

    await store.putBundle('f', signed);
    expect((await store.getBundle('f'))?.bundle.familyId).toBe('f');
    expect(await store.getBundle('missing')).toBeNull();
  });

  test('re-pushing a bundle replaces it rather than failing on the primary key', async () => {
    const store = createD1Store(fakeD1());
    await store.createFamily({ id: 'f', ownerToken: 'owner' });

    await store.putBundle('f', signed);
    await store.putBundle('f', { ...signed, signature: 'newer' });
    expect((await store.getBundle('f'))?.signature).toBe('newer');
  });

  test('a corrupt stored bundle yields null rather than throwing (default-deny)', async () => {
    const db = fakeD1();
    const store = createD1Store(db);
    await store.createFamily({ id: 'f', ownerToken: 'owner' });
    await db
      .prepare('INSERT INTO bundles (family_id, signed) VALUES (?, ?)')
      .bind('f', '{"bundle":"not-a-bundle"}')
      .run();

    expect(await store.getBundle('f')).toBeNull();
  });
});
