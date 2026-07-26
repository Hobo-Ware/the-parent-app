/**
 * Full parent -> child loop, headless and in-process: the real curator brain
 * (createCuratorSession) and the real consumer brain (createChildSession) drive
 * each other through the typed client and an in-memory Sync Core. No server,
 * browser, or emulator - the whole contract runs under `bun test`.
 *
 * Asserts the product invariants across the trust boundary, not implementation:
 * default-deny, curate propagation, revoke, distrust, and unpaired rejection.
 */
import { describe, expect, test } from 'bun:test';
import { createSyncClient, type FetchLike } from '@the-parent-app/api-client';
import { createCuratorSession } from '@the-parent-app/parent-web/session';
import { createChildSession } from '@the-parent-app/child/session';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';
import { exportVerifyKey, generateSigningKeyPair } from '@the-parent-app/core/bundle';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { isEntryAllowed } from '@the-parent-app/core/whitelist';

const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Approved',
  addedAtMs: 1,
  addedBy: 'parent',
};

// One paired parent + child wired to a fresh in-memory backend.
async function pairedLoop() {
  const app = createApp({ store: createMemoryStore(), syncEndpoint: 'https://sync.test' });
  const fetch: FetchLike = (input, init) => Promise.resolve(app.request(input, init));
  const client = createSyncClient({ baseUrl: '', fetch });

  const parent = await createCuratorSession({ client, now: () => 1 });
  const pairing = await parent.pair();
  const child = await createChildSession({ client, pairing });
  return { client, parent, pairing, child };
}

describe('integration: parent -> child loop', () => {
  test('default-deny: a child sees nothing until the parent publishes', async () => {
    const { child } = await pairedLoop();
    expect(await child.sync()).toBeNull();
  });

  test('curate: an approved entry reaches the child on next sync', async () => {
    const { parent, child } = await pairedLoop();
    await parent.add(channel);

    const whitelist = await child.sync();
    if (!whitelist) throw new Error('expected a verified whitelist');
    expect(child.approvedVideos(whitelist)).toHaveLength(1);
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
  });

  test('revoke: removing an entry drops it from the child', async () => {
    const { parent, child } = await pairedLoop();
    await parent.add(channel);
    await parent.remove(entryId(channel));

    const whitelist = await child.sync();
    if (!whitelist) throw new Error('expected a verified (empty) whitelist');
    expect(child.approvedVideos(whitelist)).toHaveLength(0);
    expect(isEntryAllowed(whitelist, channel)).toBe(false);
  });

  test('distrust: a bundle signed by another key does not verify (default-deny)', async () => {
    const { client, parent, pairing } = await pairedLoop();
    await parent.add(channel);

    const { publicKey } = await generateSigningKeyPair();
    const wrongKey = await exportVerifyKey(publicKey);
    const impostorChild = await createChildSession({
      client,
      pairing: { ...pairing, publicKey: wrongKey },
    });
    expect(await impostorChild.sync()).toBeNull();
  });

  test('unpaired: a bogus device token is rejected, never served the whitelist', async () => {
    const { client, parent, pairing } = await pairedLoop();
    await parent.add(channel);

    const unpaired = await createChildSession({
      client,
      pairing: { ...pairing, deviceToken: 'not-a-valid-token' },
    });
    await expect(unpaired.sync()).rejects.toThrow();
  });
});
