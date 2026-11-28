import { describe, expect, test } from 'bun:test';
import { createSyncClient } from '@the-parent-app/api-client';
import { type CuratorState, type CuratorStateStore } from '@the-parent-app/core/curatorState';
import { encodeParentLink } from '@the-parent-app/core/parentLink';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';
import { adoptCode, bootCurator, createFamily } from './bootCurator';
import { createDemoClient } from './demoClient';

function memoryStateStore(): CuratorStateStore & { peek(): CuratorState | null } {
  let state: CuratorState | null = null;
  return {
    load: () => Promise.resolve(state),
    save: (next) => {
      state = next;
      return Promise.resolve();
    },
    peek: () => state,
  };
}

function guardedClient() {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.test',
    signupSecret: 'invite',
  });
  return createSyncClient({ baseUrl: '', fetch: async (input, init) => app.request(input, init) });
}

describe('parent-web: bootCurator', () => {
  test('should ask for setup in real mode with nothing saved, never creating a family', async () => {
    const client = guardedClient();
    const store = memoryStateStore();
    expect(await bootCurator({ client, store, hash: '', demo: false })).toEqual({ kind: 'setup' });
    expect(store.peek()).toBeNull();
  });

  test('should create a family only with an accepted invite code', async () => {
    const client = guardedClient();
    const store = memoryStateStore();

    const rejected = await createFamily({ client, store, inviteCode: 'wrong' });
    expect(rejected).toEqual({
      error: 'That invite code was not accepted. Check it and try again.',
    });

    const created = await createFamily({ client, store, inviteCode: 'invite' });
    if (!('session' in created)) throw new Error(created.error);
    expect(store.peek()?.familyId).toBe(created.session.familyId);

    const booted = await bootCurator({ client, store, hash: '', demo: false });
    expect(booted.kind === 'ready' && booted.session.familyId).toBe(created.session.familyId);
  });

  test('should adopt a parent link from the fragment into an empty browser', async () => {
    const client = guardedClient();
    const first = await createFamily({ client, store: memoryStateStore(), inviteCode: 'invite' });
    if (!('session' in first)) throw new Error(first.error);
    const code = encodeParentLink(await first.session.parentLink());

    const store = memoryStateStore();
    const booted = await bootCurator({ client, store, hash: `#parent=${code}`, demo: false });
    expect(booted.kind).toBe('ready');
    expect(store.peek()?.familyId).toBe(first.session.familyId);
  });

  test('should ask before replacing a different saved family', async () => {
    const client = guardedClient();
    const a = await createFamily({ client, store: memoryStateStore(), inviteCode: 'invite' });
    const store = memoryStateStore();
    const b = await createFamily({ client, store, inviteCode: 'invite' });
    if (!('session' in a) || !('session' in b)) throw new Error('setup failed');

    const code = encodeParentLink(await a.session.parentLink());
    const result = await adoptCode({ client, store, input: code });
    expect(result.kind).toBe('confirm-replace');
    expect(store.peek()?.familyId).toBe(b.session.familyId);

    const same = await adoptCode({
      client,
      store,
      input: encodeParentLink(await b.session.parentLink()),
    });
    expect(same.kind).toBe('ready');
  });

  test('should explain an invalid or unknown link instead of failing silently', async () => {
    const client = guardedClient();
    const store = memoryStateStore();
    expect(await bootCurator({ client, store, hash: '#parent=garbage', demo: false })).toEqual({
      kind: 'setup',
      notice: 'That parent link or recovery code is not valid.',
    });

    const unknown = encodeParentLink({
      version: 1,
      familyId: 'nope',
      ownerToken: 'nope',
      signingKey: 'k',
      verifyKey: 'k',
    });
    const result = await adoptCode({ client, store, input: unknown });
    expect(result.kind === 'setup' && result.notice).toContain('does not know');
  });

  test('should start a demo family on its own in demo mode', async () => {
    const booted = await bootCurator({
      client: createDemoClient(),
      store: memoryStateStore(),
      hash: '',
      demo: true,
    });
    expect(booted.kind).toBe('ready');
  });
});
