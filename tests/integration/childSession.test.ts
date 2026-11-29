import { describe, expect, test } from 'bun:test';
import {
  buildBundle,
  exportVerifyKey,
  generateSigningKeyPair,
  signBundle,
} from '@the-parent-app/core/bundle';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { type PairingPayload } from '@the-parent-app/core/pairing';
import { fromEntries, isEntryAllowed } from '@the-parent-app/core/whitelist';
import { type SyncClient } from '@the-parent-app/api-client';
import { createChildSession } from './childSession';

const meta = { title: 'Approved', addedAtMs: 1, addedBy: 'parent' };
const channel: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };
const video: WhitelistEntry = { kind: 'youtube', target: 'video', refId: 'vid-1', ...meta };
const playlist: WhitelistEntry = { kind: 'youtube', target: 'playlist', refId: 'pl-1', ...meta };
const site: WhitelistEntry = { kind: 'website', urlPattern: 'https://x.com/*', ...meta };

async function signedFor(privateKey: CryptoKey) {
  const bundle = buildBundle({
    familyId: 'fam-1',
    issuedAtMs: 1,
    whitelist: fromEntries([channel, video, playlist, site]),
  });
  return signBundle(bundle, privateKey);
}

async function pairingFor(publicKey: CryptoKey): Promise<PairingPayload> {
  return {
    familyId: 'fam-1',
    deviceToken: 'device-token',
    syncEndpoint: 'https://sync.test',
    publicKey: await exportVerifyKey(publicKey),
  };
}

const clientReturning = (signed: unknown): SyncClient =>
  ({ pullBundle: async () => signed }) as unknown as SyncClient;

describe('child: childSession', () => {
  test('pulls, verifies, and plays only approved YouTube videos', async () => {
    const { privateKey, publicKey } = await generateSigningKeyPair();
    const session = await createChildSession({
      client: clientReturning(await signedFor(privateKey)),
      pairing: await pairingFor(publicKey),
    });

    const whitelist = await session.sync();
    if (!whitelist) throw new Error('expected a verified whitelist');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);

    // Containers stay out of the feed: the player takes a video id, so a channel
    // or playlist id would render a tile that cannot play.
    expect(session.approvedVideos(whitelist).map((entry) => (entry.kind === 'youtube' ? entry.refId : null))).toEqual(['vid-1']);
  });

  test('a bundle signed by a different key is rejected (locked, nothing to play)', async () => {
    const issuer = await generateSigningKeyPair();
    const attacker = await generateSigningKeyPair();
    const session = await createChildSession({
      client: clientReturning(await signedFor(attacker.privateKey)),
      pairing: await pairingFor(issuer.publicKey),
    });
    expect(await session.sync()).toBeNull();
  });

  test('an empty server (no bundle yet) yields null', async () => {
    const { publicKey } = await generateSigningKeyPair();
    const session = await createChildSession({
      client: clientReturning(null),
      pairing: await pairingFor(publicKey),
    });
    expect(await session.sync()).toBeNull();
  });
});
