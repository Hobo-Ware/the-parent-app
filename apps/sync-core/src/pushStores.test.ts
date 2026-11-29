import { describe, expect, test } from 'bun:test';
import { createD1Store } from './d1Store';
import { fakeD1 } from './fakeD1';
import { createMemoryStore } from './memoryStore';
import { createSqliteStore } from './sqliteStore';
import { type FamilyStore, type StoredPushSubscription } from './store';

const stores: ReadonlyArray<[string, () => FamilyStore]> = [
  ['memory', createMemoryStore],
  ['sqlite', () => createSqliteStore(':memory:')],
  ['d1', () => createD1Store(fakeD1())],
];

const subscription = (
  endpoint: string,
  createdAtMs: number,
  familyId = 'f',
): StoredPushSubscription => ({
  familyId,
  endpoint,
  p256dh: `key-${endpoint}`,
  auth: `auth-${endpoint}`,
  createdAtMs,
});

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store push subscriptions`, () => {
    test('should list only one family subscriptions, oldest first', async () => {
      const store = make();
      await store.addPushSubscription(subscription('https://p/b', 2));
      await store.addPushSubscription(subscription('https://p/a', 1));
      await store.addPushSubscription(subscription('https://p/x', 3, 'other'));
      expect(await store.listPushSubscriptions('f')).toEqual([
        subscription('https://p/a', 1),
        subscription('https://p/b', 2),
      ]);
      expect(await store.listPushSubscriptions('nobody')).toEqual([]);
    });

    test('should replace the subscription for the same endpoint', async () => {
      const store = make();
      await store.addPushSubscription(subscription('https://p/a', 1));
      await store.addPushSubscription({ ...subscription('https://p/a', 5), auth: 'fresh' });
      expect(await store.listPushSubscriptions('f')).toEqual([
        { ...subscription('https://p/a', 5), auth: 'fresh' },
      ]);
    });

    test('should keep the same endpoint separate per family', async () => {
      const store = make();
      await store.addPushSubscription(subscription('https://p/a', 1));
      await store.addPushSubscription(subscription('https://p/a', 2, 'other'));
      await store.deletePushSubscription('f', 'https://p/a');
      expect(await store.listPushSubscriptions('f')).toEqual([]);
      expect(await store.listPushSubscriptions('other')).toHaveLength(1);
    });

    test('should ignore deleting an unknown subscription', async () => {
      const store = make();
      await store.deletePushSubscription('f', 'https://p/none');
      expect(await store.listPushSubscriptions('f')).toEqual([]);
    });
  });
}
