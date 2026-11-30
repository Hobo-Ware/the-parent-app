import { describe, expect, test } from 'bun:test';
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

for (const [label, make] of stores) {
  describe(`sync-core: ${label} store devices`, () => {
    test('should keep the first id and day and move the last seen day', async () => {
      const store = make();
      await store.addDevice({ familyId: 'f', token: 't', revoked: false });
      expect((await store.findDevice('f', 't'))?.lastSeenDay ?? null).toBeNull();

      await store.markDeviceSeen({ familyId: 'f', token: 't', deviceId: 'd1', day: '2026-11-29' });
      await store.markDeviceSeen({ familyId: 'f', token: 't', deviceId: 'ignored', day: '2026-11-30' });
      await store.nameDevice({ familyId: 'f', token: 't', name: 'Pixel 8a' });

      expect((await store.findDevice('f', 't'))?.lastSeenDay).toBe('2026-11-30');
      expect(await store.listDevices('f')).toEqual([
        { id: 'd1', name: 'Pixel 8a', pairedDay: '2026-11-29', lastSeenDay: '2026-11-30' },
      ]);
      expect(await store.listDevices('other')).toEqual([]);
    });

    test('should revoke by id within the family only', async () => {
      const store = make();
      await store.addDevice({ familyId: 'f', token: 't', revoked: false });
      await store.addDevice({ familyId: 'g', token: 'u', revoked: false });
      await store.markDeviceSeen({ familyId: 'f', token: 't', deviceId: 'd1', day: '2026-11-29' });
      await store.markDeviceSeen({ familyId: 'g', token: 'u', deviceId: 'd1', day: '2026-11-29' });

      await store.revokeDeviceById('f', 'd1');
      expect((await store.findDevice('f', 't'))?.revoked).toBe(true);
      expect((await store.findDevice('g', 'u'))?.revoked).toBe(false);
      expect(await store.listDevices('f')).toEqual([]);
      expect(await store.listDevices('g')).toHaveLength(1);
    });
  });
}
