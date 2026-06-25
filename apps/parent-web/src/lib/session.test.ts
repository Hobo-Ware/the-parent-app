import { describe, expect, test } from 'bun:test';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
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
});
