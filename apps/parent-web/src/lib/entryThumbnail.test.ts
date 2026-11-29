import { describe, expect, it } from 'bun:test';
import { entryThumbnail } from './entryThumbnail';

const meta = { title: 'T', addedAtMs: 0, addedBy: 'parent' };

describe('util: entryThumbnail', () => {
  it('should point a video at its YouTube thumbnail', () => {
    expect(entryThumbnail({ ...meta, kind: 'youtube', target: 'video', refId: 'abc_123' })).toBe(
      'https://i.ytimg.com/vi/abc_123/mqdefault.jpg',
    );
  });

  it('should have no thumbnail for channels, playlists or other kinds', () => {
    expect(
      entryThumbnail({ ...meta, kind: 'youtube', target: 'channel', refId: 'UC1' }),
    ).toBeNull();
    expect(entryThumbnail({ ...meta, kind: 'website', urlPattern: 'example.com' })).toBeNull();
  });
});
