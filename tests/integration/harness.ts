/**
 * One family's world, in process: a Sync Core over an in-memory store, the typed
 * client wired straight to it, and a curator state store standing in for the
 * browser's. Calling parent() twice is a parent restart against the same backend
 * and the same persisted identity.
 */
import { createSyncClient, type FetchLike, type SyncClient } from '@the-parent-app/api-client';
import { createChildSession, type ChildSession } from './childSession';
import { createCuratorSession, type CuratorSession } from '@the-parent-app/parent-web/session';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';
import { type CuratorState, type CuratorStateStore } from '@the-parent-app/core/curatorState';
import { type PairingPayload } from '@the-parent-app/core/pairing';

export interface Harness {
  readonly client: SyncClient;
  /** A curator session restoring from (and saving to) the shared store. */
  parent(): Promise<CuratorSession>;
  /** A curator session with no persistence, as the app behaved before it existed. */
  ephemeralParent(): Promise<CuratorSession>;
  child(pairing: PairingPayload): Promise<ChildSession>;
}

export function createHarness(): Harness {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.test',
    signupProofBits: 4,
  });
  const fetch: FetchLike = (input, init) => Promise.resolve(app.request(input, init));
  const client = createSyncClient({ baseUrl: '', fetch });

  let state: CuratorState | null = null;
  const store: CuratorStateStore = {
    load: () => Promise.resolve(state),
    save: (next) => {
      state = next;
      return Promise.resolve();
    },
  };

  const now = () => 1;

  return {
    client,
    parent: () => createCuratorSession({ client, store, now }),
    ephemeralParent: () => createCuratorSession({ client, now }),
    child: (pairing) => createChildSession({ client, pairing }),
  };
}
