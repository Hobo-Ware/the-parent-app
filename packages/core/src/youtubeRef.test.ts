import { describe, expect, test } from 'bun:test';
import { parseYouTubeRef, type YouTubeRef } from './youtubeRef';

const VIDEO = 'dQw4w9WgXcQ';
const CHANNEL = 'UCrNnk0wFBnCS1awGjq_ijGQ';
const PLAYLIST = 'PLRqwX-V7Uu6ZiZxtDDRCi6uhfTH4FilpH';

const v: YouTubeRef = { target: 'video', refId: VIDEO };
const c: YouTubeRef = { target: 'channel', refId: CHANNEL };
const p: YouTubeRef = { target: 'playlist', refId: PLAYLIST };

const cases: ReadonlyArray<[string, YouTubeRef | null]> = [
  [VIDEO, v],
  [`  ${VIDEO}\n`, v],
  [`https://www.youtube.com/watch?v=${VIDEO}`, v],
  [`https://youtube.com/watch?v=${VIDEO}&t=42s`, v],
  [`http://www.youtube.com/watch?feature=share&v=${VIDEO}`, v],
  [`www.youtube.com/watch?v=${VIDEO}`, v],
  [`youtube.com/watch?v=${VIDEO}`, v],
  [`https://www.youtube.com/watch?v=${VIDEO}&list=${PLAYLIST}`, v],
  [`https://m.youtube.com/watch?v=${VIDEO}`, v],
  [`https://music.youtube.com/watch?v=${VIDEO}`, v],
  [`https://youtu.be/${VIDEO}`, v],
  [`https://youtu.be/${VIDEO}?si=abc123`, v],
  [`youtu.be/${VIDEO}`, v],
  [`https://www.youtube.com/embed/${VIDEO}?autoplay=1`, v],
  [`https://www.youtube.com/live/${VIDEO}`, v],
  [`HTTPS://WWW.YOUTUBE.COM/watch?v=${VIDEO}`, v],

  [`https://www.youtube.com/shorts/${VIDEO}`, null],
  [`https://youtube.com/shorts/${VIDEO}?feature=share`, null],
  [`https://m.youtube.com/shorts/${VIDEO}`, null],
  ['https://www.youtube.com/@PBSKIDS/shorts', null],

  [`https://www.youtube.com/playlist?list=${PLAYLIST}`, p],
  [`https://music.youtube.com/playlist?list=${PLAYLIST}`, p],
  [`https://www.youtube.com/playlist?list=RD${VIDEO}`, null],

  [`https://www.youtube.com/channel/${CHANNEL}`, c],
  [`https://www.youtube.com/channel/${CHANNEL}/videos`, c],
  [CHANNEL, c],

  ['https://www.youtube.com/@PBSKIDS', { target: 'handle', handle: 'PBSKIDS' }],
  ['https://www.youtube.com/@PBSKIDS/videos', { target: 'handle', handle: 'PBSKIDS' }],
  ['https://m.youtube.com/@sesamestreet?si=x', { target: 'handle', handle: 'sesamestreet' }],
  ['@Bluey.Official', { target: 'handle', handle: 'Bluey.Official' }],

  ['', null],
  ['   ', null],
  ['hello', null],
  ['dQw4w9WgXc', null],
  ['dQw4w9WgXcQQ', null],
  ['dQw4w9WgX!Q', null],
  ['UCshort', null],
  ['https://www.youtube.com/', null],
  ['https://www.youtube.com/watch', null],
  ['https://www.youtube.com/watch?v=short', null],
  [`https://www.youtube.com/watch?v=${VIDEO}x`, null],
  ['https://www.youtube.com/channel/not-a-channel', null],
  ['https://www.youtube.com/playlist', null],
  ['https://www.youtube.com/playlist?list=WL', null],
  ['https://www.youtube.com/@', null],
  ['https://www.youtube.com/@a', null],
  ['https://www.youtube.com/@%E0%A4%A', null],
  ['https://www.youtube.com/results?search_query=cats', null],
  ['https://www.youtube.com/feed/trending', null],
  ['https://www.youtube.com/user/somebody', null],
  [`https://youtube.com.evil.example/watch?v=${VIDEO}`, null],
  [`https://evil.example/watch?v=${VIDEO}`, null],
  [`https://evilyoutube.com/watch?v=${VIDEO}`, null],
  [`https://youtu.be/`, null],
  [`javascript:alert('${VIDEO}')`, null],
  [`ftp://youtube.com/watch?v=${VIDEO}`, null],
  ['not a url at all', null],
  [`https://www.youtube.com/watch?v=${'a'.repeat(3000)}`, null],
];

describe('core: parseYouTubeRef', () => {
  test.each(cases)('should parse %p', (input, expected) => {
    expect(parseYouTubeRef(input)).toEqual(expected);
  });

  test('should never return a refId outside the safe id alphabet', () => {
    const noisy = ['<script>', '%00', '../../etc', 'a b c', '"quoted"', '\u0000', '😀😀😀'];
    for (const junk of noisy) {
      for (const input of [junk, `https://youtube.com/watch?v=${junk}`, `https://youtu.be/${junk}`]) {
        const ref = parseYouTubeRef(input);
        if (ref && ref.target !== 'handle') expect(ref.refId).toMatch(/^[A-Za-z0-9_-]+$/);
      }
    }
  });
});
