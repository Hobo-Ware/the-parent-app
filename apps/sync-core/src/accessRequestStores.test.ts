import { describe, expect, test } from 'bun:test';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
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

function request(overrides: Partial<AccessRequest> & { id: string }): AccessRequest {
  return {
    target: 'video',
    refId: overrides.id,
    title: `Title ${overrides.id}`,
    status: 'pending',
    createdAtMs: 100,
    ...overrides,
  };
}

for (const [name, make] of stores) {
  describe(`sync-core: ${name} store access requests`, () => {
    test('should round-trip every field and omit absent optionals', async () => {
      const store = make();
      const full = request({
        id: 'r1',
        channelTitle: 'PBS KIDS',
        thumbnailUrl: 'https://i.ytimg.com/vi/x/hqdefault.jpg',
      });
      const created = await store.createRequest({ familyId: 'f', deviceToken: 'd', request: full });
      expect(created).toEqual({ request: full, created: true });

      const bare = await store.createRequest({
        familyId: 'f',
        deviceToken: 'd',
        request: request({ id: 'r2' }),
      });
      expect(JSON.parse(JSON.stringify(bare.request))).toEqual({
        id: 'r2',
        target: 'video',
        refId: 'r2',
        title: 'Title r2',
        status: 'pending',
        createdAtMs: 100,
      });
    });

    test('should keep the first request for the same target and ref in a family', async () => {
      const store = make();
      await store.createRequest({ familyId: 'f', deviceToken: 'd', request: request({ id: 'a', refId: 'x' }) });
      const again = await store.createRequest({
        familyId: 'f',
        deviceToken: 'other',
        request: request({ id: 'b', refId: 'x' }),
      });
      expect(again.created).toBe(false);
      expect(again.request.id).toBe('a');

      const otherTarget = await store.createRequest({
        familyId: 'f',
        deviceToken: 'd',
        request: request({ id: 'c', refId: 'x', target: 'channel' }),
      });
      expect(otherTarget.created).toBe(true);

      const otherFamily = await store.createRequest({
        familyId: 'g',
        deviceToken: 'd',
        request: request({ id: 'e', refId: 'x' }),
      });
      expect(otherFamily.created).toBe(true);
      expect((await store.findRequestByRef('f', 'video', 'x'))?.id).toBe('a');
      expect(await store.findRequestByRef('f', 'playlist', 'x')).toBeNull();
    });

    test('should list pending first then newest, and scope device lists', async () => {
      const store = make();
      const add = (id: string, deviceToken: string, createdAtMs: number) =>
        store.createRequest({ familyId: 'f', deviceToken, request: request({ id, createdAtMs }) });
      await add('old', 'd1', 1);
      await add('mid', 'd2', 2);
      await add('new', 'd1', 3);
      await store.decideRequest({ familyId: 'f', id: 'new', status: 'approved', decidedAtMs: 4 });

      expect((await store.listRequests('f')).map((r) => r.id)).toEqual(['mid', 'old', 'new']);
      expect((await store.listDeviceRequests('f', 'd1')).map((r) => r.id)).toEqual(['new', 'old']);
      expect(await store.listDeviceRequests('f', 'nobody')).toEqual([]);
      expect(await store.listRequests('g')).toEqual([]);
      expect(await store.countPendingRequests('f')).toBe(2);
    });

    test('should decide, delete, and report a missing request as null', async () => {
      const store = make();
      await store.createRequest({ familyId: 'f', deviceToken: 'd', request: request({ id: 'r' }) });

      const decided = await store.decideRequest({
        familyId: 'f',
        id: 'r',
        status: 'denied',
        decidedAtMs: 500,
      });
      expect(decided).toMatchObject({ id: 'r', status: 'denied', decidedAtMs: 500 });
      expect(
        await store.decideRequest({ familyId: 'g', id: 'r', status: 'approved', decidedAtMs: 1 }),
      ).toBeNull();

      await store.deleteRequest('g', 'r');
      expect(await store.listRequests('f')).toHaveLength(1);
      await store.deleteRequest('f', 'r');
      expect(await store.listRequests('f')).toHaveLength(0);
    });

    test('should prune requests created before the cutoff in every family', async () => {
      const store = make();
      await store.createRequest({ familyId: 'f', deviceToken: 'd', request: request({ id: 'a', createdAtMs: 10 }) });
      await store.createRequest({ familyId: 'g', deviceToken: 'd', request: request({ id: 'b', createdAtMs: 10 }) });
      await store.createRequest({ familyId: 'f', deviceToken: 'd', request: request({ id: 'c', createdAtMs: 20 }) });

      await store.pruneRequests(20);
      expect((await store.listRequests('f')).map((r) => r.id)).toEqual(['c']);
      expect(await store.listRequests('g')).toEqual([]);
    });
  });
}
