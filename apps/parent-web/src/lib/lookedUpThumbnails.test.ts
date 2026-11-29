import { describe, expect, it } from 'bun:test';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { entryLookupUrl, lookUpMissingThumbnails, readThumbnails } from './lookedUpThumbnails';

const meta = { title: 'T', addedAtMs: 0, addedBy: 'parent' };
const channel: WhitelistEntry = { ...meta, kind: 'youtube', target: 'channel', refId: 'UC1' };
const playlist: WhitelistEntry = { ...meta, kind: 'youtube', target: 'playlist', refId: 'PL1' };
const video: WhitelistEntry = { ...meta, kind: 'youtube', target: 'video', refId: 'v1' };
const AVATAR = 'https://yt3.googleusercontent.com/abc=s176';

describe('util: lookedUpThumbnails', () => {
  it('should look up channels and playlists only', () => {
    expect(entryLookupUrl(channel)).toBe('https://www.youtube.com/channel/UC1');
    expect(entryLookupUrl(playlist)).toBe('https://www.youtube.com/playlist?list=PL1');
    expect(entryLookupUrl(video)).toBeNull();
    expect(entryLookupUrl({ ...meta, kind: 'website', urlPattern: 'a.com' })).toBeNull();
  });

  it('should look up only entries with no known picture', async () => {
    const asked: string[] = [];
    const found = await lookUpMissingThumbnails({
      entries: [channel, playlist, video],
      known: { [entryId(playlist)]: AVATAR },
      lookup: async (url) => {
        asked.push(url);
        return { target: 'channel', refId: 'UC1', title: 'T', thumbnailUrl: AVATAR };
      },
    });
    expect(asked).toEqual(['https://www.youtube.com/channel/UC1']);
    expect(found).toEqual({ [entryId(channel)]: AVATAR });
  });

  it('should drop pictures from other hosts and failed lookups', async () => {
    const found = await lookUpMissingThumbnails({
      entries: [channel, playlist],
      known: {},
      lookup: async (url) => {
        if (url.includes('playlist')) throw new Error('offline');
        return { target: 'channel', refId: 'UC1', title: 'T', thumbnailUrl: 'https://evil.example/x.png' };
      },
    });
    expect(found).toEqual({});
  });

  it('should read back only valid stored pictures', () => {
    const stored = JSON.stringify({ a: AVATAR, b: 'https://evil.example/x.png', c: 3 });
    expect(readThumbnails({ read: () => stored, write: () => {} })).toEqual({ a: AVATAR });
    expect(readThumbnails({ read: () => 'not json', write: () => {} })).toEqual({});
    expect(readThumbnails({ read: () => null, write: () => {} })).toEqual({});
  });
});
