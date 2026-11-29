/**
 * End-to-end through the typed client: parent curates and pushes, child pulls
 * and verifies - exercising createSyncClient against the real app in-process.
 */
import { describe, expect, test } from 'bun:test';
import { createSyncClient, type FetchLike } from '@the-parent-app/api-client';
import { SyncRequestError } from '@the-parent-app/api-client/SyncRequestError';
import {
  buildBundle,
  generateSigningKeyPair,
  signBundle,
  verifyBundle,
} from '@the-parent-app/core/bundle';
import { fromEntries, isEntryAllowed } from '@the-parent-app/core/whitelist';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { createApp } from './app';
import { createMemoryStore } from './memoryStore';

const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Approved',
  addedAtMs: 1,
  addedBy: 'parent',
};

describe('sync-core: end-to-end via api-client', () => {
  test('curate -> push -> pull -> verify', async () => {
    const app = createApp({
      store: createMemoryStore(),
      syncEndpoint: 'https://sync.test',
      signupProofBits: 8,
    });
    const fetch: FetchLike = (input, init) => app.request(input, init);
    const client = createSyncClient({ baseUrl: '', fetch });

    const { familyId, ownerToken } = await client.createFamily();
    const pairing = await client.pairDevice({ familyId, ownerToken });

    const { privateKey, publicKey } = await generateSigningKeyPair();
    const signed = await signBundle(
      buildBundle({ familyId, issuedAtMs: 1, whitelist: fromEntries([channel]) }),
      privateKey,
    );
    await client.pushBundle({ familyId, ownerToken, signedBundle: signed });

    const pulled = await client.pullBundle({ familyId, deviceToken: pairing.deviceToken });
    if (!pulled) throw new Error('expected a bundle on pull');
    const whitelist = await verifyBundle(pulled, publicKey);
    if (!whitelist) throw new Error('child failed to verify pulled bundle');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
  });

  test('child asks, parent lists, decides, and deletes a request', async () => {
    const app = createApp({
      store: createMemoryStore(),
      syncEndpoint: 'https://sync.test',
      signupProofBits: 8,
    });
    const fetch: FetchLike = (input, init) => app.request(input, init);
    const client = createSyncClient({ baseUrl: '', fetch });
    const { familyId, ownerToken } = await client.createFamily();
    const { deviceToken } = await client.pairDevice({ familyId, ownerToken });
    const owner = { familyId, ownerToken };

    const ask = { target: 'channel', refId: 'UCabc', title: 'A channel' } as const;
    const first = await client.createRequest({ familyId, deviceToken, request: ask });
    expect(first.created).toBe(true);
    const again = await client.createRequest({ familyId, deviceToken, request: ask });
    expect(again).toEqual({ request: first.request, created: false });

    expect(await client.listMyRequests({ familyId, deviceToken })).toEqual([first.request]);
    expect(await client.listRequests(owner)).toEqual([first.request]);

    const approved = await client.decideRequest({
      ...owner,
      requestId: first.request.id,
      status: 'approved',
    });
    expect(approved.status).toBe('approved');

    await client.deleteRequest({ ...owner, requestId: first.request.id });
    expect(await client.listRequests(owner)).toEqual([]);
    expect(await client.pullOwnerBundle(owner)).toBeNull();
  });

  test('a rejected call carries its HTTP status', async () => {
    const app = createApp({
      store: createMemoryStore(),
      syncEndpoint: 'https://sync.test',
      signupSecret: 'shh',
      signupProofBits: 8,
    });
    const fetch: FetchLike = (input, init) => app.request(input, init);
    const client = createSyncClient({ baseUrl: '', fetch });

    const rejected = await client.createFamily().catch((e: unknown) => e);
    expect(rejected).toBeInstanceOf(SyncRequestError);
    expect((rejected as SyncRequestError).status).toBe(401);
    expect((await client.createFamily({ signupSecret: 'shh' })).familyId).toBeTruthy();
  });
});
