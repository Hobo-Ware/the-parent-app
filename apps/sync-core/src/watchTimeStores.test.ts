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

const A = 'UCaaaaaaaaaaaaaaaaaaaaaa';
const B = 'UCbbbbbbbbbbbbbbbbbbbbbb';
const entry = (day: string, channelId: string, seconds: number, channelTitle = `title ${channelId}`) => ({
  day,
  channelId,
  channelTitle,
  seconds,
});

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store watch time`, () => {
    test('should sum seconds per channel, most watched first', async () => {
      const store = make();
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 60), entry('2026-11-01', B, 300)], keepFromDay: '2026-10-01' });
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 60), entry('2026-11-02', A, 400)], keepFromDay: '2026-10-01' });
      expect(await store.listWatchTime('f', '2026-10-01')).toEqual([
        { channelId: A, channelTitle: `title ${A}`, seconds: 520 },
        { channelId: B, channelTitle: `title ${B}`, seconds: 300 },
      ]);
    });

    test('should keep families apart and skip days before fromDay', async () => {
      const store = make();
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 60), entry('2026-11-10', A, 30)], keepFromDay: '2026-10-01' });
      await store.addWatchTime({ familyId: 'other', entries: [entry('2026-11-10', B, 90)], keepFromDay: '2026-10-01' });
      expect(await store.listWatchTime('f', '2026-11-05')).toEqual([{ channelId: A, channelTitle: `title ${A}`, seconds: 30 }]);
      expect(await store.listWatchTime('nobody', '2026-10-01')).toEqual([]);
    });

    test('should delete the family days before keepFromDay and only that family', async () => {
      const store = make();
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-10-01', A, 60)], keepFromDay: '2026-09-01' });
      await store.addWatchTime({ familyId: 'other', entries: [entry('2026-10-01', B, 60)], keepFromDay: '2026-09-01' });
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 10)], keepFromDay: '2026-10-15' });
      expect(await store.listWatchTime('f', '2000-01-01')).toEqual([{ channelId: A, channelTitle: `title ${A}`, seconds: 10 }]);
      expect(await store.listWatchTime('other', '2000-01-01')).toEqual([{ channelId: B, channelTitle: `title ${B}`, seconds: 60 }]);
    });

    test('should cap a day at 24 hours and show the newest title', async () => {
      const store = make();
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 80_000, 'Old')], keepFromDay: '2026-10-01' });
      await store.addWatchTime({ familyId: 'f', entries: [entry('2026-11-01', A, 80_000, 'Old'), entry('2026-11-02', A, 10, 'New')], keepFromDay: '2026-10-01' });
      expect(await store.listWatchTime('f', '2026-10-01')).toEqual([{ channelId: A, channelTitle: 'New', seconds: 86_410 }]);
    });
  });
}
