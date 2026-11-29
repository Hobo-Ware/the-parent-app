import { describe, expect, test } from 'bun:test';
import { BLOCK_LISTS } from './blockLists';
import { STARTER_PACKS } from './starterPacks';

const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const AVATAR_HOSTS = new Set(['yt3.googleusercontent.com', 'yt3.ggpht.com']);

const packChannels = STARTER_PACKS.flatMap((pack) => pack.channels);
const blockedChannels = BLOCK_LISTS.flatMap((list) => list.channels);

describe('packs: starter packs and block lists', () => {
  test('should use real YouTube channel ids and avatar hosts', () => {
    for (const channel of [...packChannels, ...blockedChannels]) {
      expect(channel.channelId).toMatch(CHANNEL_ID);
      expect(AVATAR_HOSTS.has(new URL(channel.avatarUrl).hostname)).toBe(true);
    }
  });

  test('should never put a blocked channel in a starter pack', () => {
    const blocked = new Set(blockedChannels.map((c) => c.channelId));
    expect(packChannels.filter((c) => blocked.has(c.channelId))).toEqual([]);
  });

  test('should list each channel once per pack and once across block lists', () => {
    for (const pack of STARTER_PACKS) {
      const ids = pack.channels.map((c) => c.channelId);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const blockedIds = blockedChannels.map((c) => c.channelId);
    expect(new Set(blockedIds).size).toBe(blockedIds.length);
  });

  test('should give every pack and list a unique id', () => {
    const ids = [...STARTER_PACKS, ...BLOCK_LISTS].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('should give every starter channel an age and a reason', () => {
    for (const channel of packChannels) {
      expect(channel.minAge).toBeGreaterThanOrEqual(1);
      expect(channel.minAge).toBeLessThanOrEqual(16);
      expect(channel.why.length).toBeGreaterThan(0);
    }
  });
});
