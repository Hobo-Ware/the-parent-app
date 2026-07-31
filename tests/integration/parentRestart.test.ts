/**
 * The durability half of the loop: a child paired before the parent restarts must
 * keep receiving curation afterwards. This is what persisting the curator's family
 * and signing key buys, and it is the limitation docs/local-loop.md used to carry.
 *
 * The last test is the negative control - it pins down what breaks without a
 * store, so the value of persistence is asserted rather than assumed.
 */
import { describe, expect, test } from 'bun:test';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { createHarness } from './harness';

const meta = { addedAtMs: 1, addedBy: 'parent' };
const before: WhitelistEntry = {
  kind: 'youtube',
  target: 'video',
  refId: 'abc',
  title: 'Approved before the restart',
  ...meta,
};
const after: WhitelistEntry = {
  kind: 'youtube',
  target: 'video',
  refId: 'xyz',
  title: 'Approved after the restart',
  ...meta,
};

describe('integration: parent restart', () => {
  test('a restarted parent keeps its family, whitelist, and pairing key', async () => {
    const harness = createHarness();
    const parent = await harness.parent();
    const pairing = await parent.pair();
    await parent.add(before);

    const restarted = await harness.parent();
    expect(restarted.familyId).toBe(parent.familyId);
    expect(restarted.entries()).toHaveLength(1);
    expect((await restarted.pair()).publicKey).toBe(pairing.publicKey);
  });

  test('a child paired before the restart still receives new curation', async () => {
    const harness = createHarness();
    const parent = await harness.parent();
    const pairing = await parent.pair();
    const child = await harness.child(pairing);

    await parent.add(before);
    const firstSync = await child.sync();
    if (!firstSync) throw new Error('expected the child to verify before the restart');
    expect(child.approvedVideos(firstSync)).toHaveLength(1);

    const restarted = await harness.parent();
    await restarted.add(after);

    // Same family (the device token still resolves) and same signing key (the
    // bundle still verifies against the key the child was paired with).
    const secondSync = await child.sync();
    if (!secondSync) throw new Error('the pairing did not survive the parent restart');
    expect(child.approvedVideos(secondSync)).toHaveLength(2);
  });

  test('without a store, a restart strands the child on a stale whitelist', async () => {
    const harness = createHarness();
    const parent = await harness.ephemeralParent();
    const pairing = await parent.pair();
    const child = await harness.child(pairing);
    await parent.add(before);

    // A fresh family and signing key, exactly what a page reload used to do.
    const reloaded = await harness.ephemeralParent();
    expect(reloaded.familyId).not.toBe(parent.familyId);
    await reloaded.add(after);

    const stale = await child.sync();
    if (!stale) throw new Error('expected the child to still verify its old bundle');
    expect(child.approvedVideos(stale).map((entry) => entry.title)).toEqual([
      'Approved before the restart',
    ]);
  });
});
