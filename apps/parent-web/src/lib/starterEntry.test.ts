import { describe, expect, test } from 'bun:test';
import { entryId } from '@the-parent-app/core/entry';
import { STARTER_PACKS } from '@the-parent-app/packs/starterPacks';
import { starterEntry } from './starterEntry';

describe('parent-web: starterEntry', () => {
  test('should allow a starter channel as a channel entry', () => {
    const channel = STARTER_PACKS.at(0)?.channels.at(0);
    if (!channel) throw new Error('no starter channel');
    const entry = starterEntry(channel, 42);
    expect(entryId(entry)).toBe(`yt:channel:${channel.channelId}`);
    expect(entry).toMatchObject({ title: channel.name, addedAtMs: 42, addedBy: 'parent' });
  });
});
