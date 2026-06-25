/**
 * End-to-end through the typed client: parent curates and pushes, child pulls
 * and verifies - exercising createSyncClient against the real app in-process.
 */
import { describe, expect, test } from 'bun:test';
import { createSyncClient, type FetchLike } from '@the-parent-app/api-client';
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
    const app = createApp({ store: createMemoryStore(), syncEndpoint: 'https://sync.test' });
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
});
