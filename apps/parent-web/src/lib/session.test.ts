import { describe, expect, test } from 'bun:test';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { type CuratorState, type CuratorStateStore } from '@the-parent-app/core/curatorState';
import { createCuratorSession } from './session';
import { createDemoClient } from './demoClient';

const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Science for Kids',
  addedAtMs: 1,
  addedBy: 'parent',
};

const fixedNow = () => 1000;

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
    const session = await createCuratorSession({ client: createDemoClient(), now: fixedNow });
    expect(session.entries()).toHaveLength(0);

    await session.add(channel);
    expect(session.entries().map(entryId)).toEqual(['yt:channel:abc']);

    await session.remove('yt:channel:abc');
    expect(session.entries()).toHaveLength(0);
  });

  test('pairing a device returns a token and the sync endpoint', async () => {
    const session = await createCuratorSession({ client: createDemoClient(), now: fixedNow });
    const pairing = await session.pair();
    expect(pairing.familyId).toBe(session.familyId);
    expect(pairing.deviceToken.length).toBeGreaterThan(10);
  });

  test('a store records the identity before any curation happens', async () => {
    const store = fakeStore();
    const session = await createCuratorSession({ client: createDemoClient(), store, now: fixedNow });

    expect(store.peek()?.familyId).toBe(session.familyId);
    expect(store.peek()?.entries).toHaveLength(0);
  });

  test('a restart reuses the persisted family, key, and whitelist', async () => {
    const client = createDemoClient();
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
    const first = await createCuratorSession({ client: createDemoClient(), store, now: fixedNow });
    await first.add(channel);

    // A different client is a different in-memory backend - the family is gone.
    const restarted = await createCuratorSession({
      client: createDemoClient(),
      store,
      now: fixedNow,
    });
    expect(restarted.familyId).not.toBe(first.familyId);
    expect(restarted.entries()).toHaveLength(0);
    expect(store.peek()?.familyId).toBe(restarted.familyId);
  });

  test('unusable stored key material falls back to a fresh family', async () => {
    const client = createDemoClient();
    const store = fakeStore();
    const first = await createCuratorSession({ client, store, now: fixedNow });

    const saved = store.peek();
    if (!saved) throw new Error('expected the identity to have been saved');
    store.poke({ ...saved, signingKey: 'not-a-key' });

    const restarted = await createCuratorSession({ client, store, now: fixedNow });
    expect(restarted.familyId).not.toBe(first.familyId);
  });
});
