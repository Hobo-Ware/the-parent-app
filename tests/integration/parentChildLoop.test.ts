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
import { exportVerifyKey, generateSigningKeyPair } from '@the-parent-app/core/bundle';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { isEntryAllowed } from '@the-parent-app/core/whitelist';
import { createHarness } from './harness';

const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Approved',
  addedAtMs: 1,
  addedBy: 'parent',
};

async function pairedLoop() {
  const harness = createHarness();
  const parent = await harness.parent();
  const pairing = await parent.pair();
  const child = await harness.child(pairing);
  return { harness, parent, pairing, child };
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
    const { harness, parent, pairing } = await pairedLoop();
    await parent.add(channel);

    const { publicKey } = await generateSigningKeyPair();
    const impostorChild = await harness.child({
      ...pairing,
      publicKey: await exportVerifyKey(publicKey),
    });
    expect(await impostorChild.sync()).toBeNull();
  });

  test('unpaired: a bogus device token is rejected, never served the whitelist', async () => {
    const { harness, parent, pairing } = await pairedLoop();
    await parent.add(channel);

    const unpaired = await harness.child({ ...pairing, deviceToken: 'not-a-valid-token' });
    await expect(unpaired.sync()).rejects.toThrow();
  });
});
