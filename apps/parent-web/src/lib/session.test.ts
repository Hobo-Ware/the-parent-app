import { describe, expect, test } from 'bun:test';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { type CuratorState, type CuratorStateStore } from '@the-parent-app/core/curatorState';
import { createSyncClient } from '@the-parent-app/api-client';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';
import { type VapidKeys } from '@the-parent-app/sync-core/vapid';
import { adoptParentLink, createCuratorSession, restoreCuratorSession } from './session';

const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Science for Kids',
  addedAtMs: 1,
  addedBy: 'parent',
};

const fixedNow = () => 1000;

function createTestClient(vapid?: VapidKeys) {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.test',
    signupProofBits: 4,
    vapid,
  });
  return createSyncClient({ baseUrl: '', fetch: async (input, init) => app.request(input, init) });
}

interface FakeStore extends CuratorStateStore {
  peek(): CuratorState | null;
  poke(state: CuratorState): void;
}

function fakeStore(): FakeStore {
  let state: CuratorState | null = null;
  return {
    load: () => Promise.resolve(state),
    save: (next) => {
      state = next;
      return Promise.resolve();
    },
    peek: () => state,
    poke: (next) => {
      state = next;
    },
  };
}

describe('parent-web: curator session', () => {
  test('starts empty, add surfaces and pushes, remove revokes', async () => {
    const session = await createCuratorSession({ client: createTestClient(), now: fixedNow });
    expect(session.entries()).toHaveLength(0);

    await session.add(channel);
    expect(session.entries().map(entryId)).toEqual(['yt:channel:abc']);

    await session.remove('yt:channel:abc');
    expect(session.entries()).toHaveLength(0);
  });

  test('should add many entries with one signed bundle', async () => {
    const client = createTestClient();
    let pushes = 0;
    const counting = { ...client, pushBundle: (input: Parameters<typeof client.pushBundle>[0]) => (pushes++, client.pushBundle(input)) };
    const session = await createCuratorSession({ client: counting, now: fixedNow });
    await session.addMany([channel, { ...channel, refId: 'def', title: 'Second' }]);
    expect(session.entries().map(entryId).sort()).toEqual(['yt:channel:abc', 'yt:channel:def']);
    expect(pushes).toBe(1);
  });

  test('pairing a device returns a token and the sync endpoint', async () => {
    const session = await createCuratorSession({ client: createTestClient(), now: fixedNow });
    const pairing = await session.pair();
    expect(pairing.familyId).toBe(session.familyId);
    expect(pairing.deviceToken.length).toBeGreaterThan(10);
  });

  test('a store records the identity before any curation happens', async () => {
    const store = fakeStore();
    const session = await createCuratorSession({ client: createTestClient(), store, now: fixedNow });

    expect(store.peek()?.familyId).toBe(session.familyId);
    expect(store.peek()?.entries).toHaveLength(0);
  });

  test('a restart reuses the persisted family, key, and whitelist', async () => {
    const client = createTestClient();
    const store = fakeStore();

    const first = await createCuratorSession({ client, store, now: fixedNow });
    await first.add(channel);
    const firstPairing = await first.pair();

    const restarted = await createCuratorSession({ client, store, now: fixedNow });
    expect(restarted.familyId).toBe(first.familyId);
    expect(restarted.entries().map(entryId)).toEqual(['yt:channel:abc']);

    // The same signing key, so a device paired before the restart still verifies.
    expect((await restarted.pair()).publicKey).toBe(firstPairing.publicKey);
  });

  test('a family the server no longer honors is replaced, not retried', async () => {
    const store = fakeStore();
    const first = await createCuratorSession({ client: createTestClient(), store, now: fixedNow });
    await first.add(channel);

    // A different client is a different in-memory backend - the family is gone.
    const restarted = await createCuratorSession({
      client: createTestClient(),
      store,
      now: fixedNow,
    });
    expect(restarted.familyId).not.toBe(first.familyId);
    expect(restarted.entries()).toHaveLength(0);
    expect(store.peek()?.familyId).toBe(restarted.familyId);
  });

  test('unusable stored key material falls back to a fresh family', async () => {
    const client = createTestClient();
    const store = fakeStore();
    const first = await createCuratorSession({ client, store, now: fixedNow });

    const saved = store.peek();
    if (!saved) throw new Error('expected the identity to have been saved');
    store.poke({ ...saved, signingKey: 'not-a-key' });

    const restarted = await createCuratorSession({ client, store, now: fixedNow });
    expect(restarted.familyId).not.toBe(first.familyId);
  });

  test('restoring with nothing saved yields null and never creates a family', async () => {
    const client = createTestClient();
    expect(await restoreCuratorSession({ client, store: fakeStore() })).toBeNull();
  });

  test('a parent link adopts the family, its key, and its signed whitelist', async () => {
    const client = createTestClient();
    const first = await createCuratorSession({ client, store: fakeStore(), now: fixedNow });
    await first.add(channel);
    const firstPairing = await first.pair();

    const secondStore = fakeStore();
    const adopted = await adoptParentLink({
      client,
      store: secondStore,
      link: await first.parentLink(),
      now: fixedNow,
    });
    if (!adopted.ok) throw new Error(`adopt failed: ${adopted.reason}`);

    expect(adopted.session.familyId).toBe(first.familyId);
    expect(adopted.session.entries().map(entryId)).toEqual(['yt:channel:abc']);
    expect((await adopted.session.pair()).publicKey).toBe(firstPairing.publicKey);
    expect(secondStore.peek()?.familyId).toBe(first.familyId);
  });

  test('a parent link with a different key or an unknown family is refused', async () => {
    const client = createTestClient();
    const first = await createCuratorSession({ client, now: fixedNow });
    await first.add(channel);
    const other = await createCuratorSession({ client, now: fixedNow });
    const link = await first.parentLink();
    const otherLink = await other.parentLink();

    const wrongKey = await adoptParentLink({
      client,
      link: { ...link, signingKey: otherLink.signingKey, verifyKey: otherLink.verifyKey },
    });
    expect(wrongKey).toEqual({ ok: false, reason: 'bad-bundle' });

    const brokenKey = await adoptParentLink({ client, link: { ...link, verifyKey: 'nope' } });
    expect(brokenKey).toEqual({ ok: false, reason: 'bad-keys' });

    const gone = await adoptParentLink({ client, link: { ...link, ownerToken: 'stolen' } });
    expect(gone).toEqual({ ok: false, reason: 'unknown-family' });
  });

  test('requests flow through the owner session', async () => {
    const client = createTestClient();
    const session = await createCuratorSession({ client, now: fixedNow });
    const { deviceToken } = await session.pair();
    const { request } = await client.createRequest({
      familyId: session.familyId,
      deviceToken,
      request: { target: 'video', refId: 'dQw4w9WgXcQ', title: 'A video' },
    });

    expect((await session.listRequests()).map((r) => r.id)).toEqual([request.id]);
    expect((await session.decideRequest(request.id, 'approved')).status).toBe('approved');
    await session.deleteRequest(request.id);
    expect(await session.listRequests()).toEqual([]);
  });

  test('push settings flow through the owner session', async () => {
    const off = await createCuratorSession({ client: createTestClient(), now: fixedNow });
    expect(await off.pushConfig()).toEqual({ available: false });

    const vapid = { publicKey: 'pub', privateKey: 'priv', subject: 'mailto:p@example.com' };
    const on = await createCuratorSession({ client: createTestClient(vapid), now: fixedNow });
    expect(await on.pushConfig()).toEqual({ available: true, publicKey: 'pub' });

    const subscription = {
      endpoint: 'https://push.example.com/x',
      keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    };
    await on.subscribePush(subscription);
    await on.unsubscribePush(subscription.endpoint);
  });
});
