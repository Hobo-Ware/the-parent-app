import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { type UpstreamFetch } from './lookupYouTube';
import { createMemoryStore } from './memoryStore';

const CHANNEL_ID = 'UCrNnk0wFBnCS1awGjq_ijGQ';
const CHANNEL_HTML =
  `<html><body><link rel="canonical" href="https://www.youtube.com/channel/${CHANNEL_ID}">` +
  '<meta property="og:title" content="PBS KIDS">' +
  '<meta property="og:image" content="https://yt3.googleusercontent.com/abc=s900"></body></html>';
const VIDEO_OEMBED = {
  title: 'Never Gonna Give You Up',
  author_name: 'Rick Astley',
  thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
};

interface Seen {
  url: string;
  headers: Headers;
}

function youtubeFake(routes: Record<string, () => Response>) {
  const seen: Seen[] = [];
  const fetch: UpstreamFetch = async (url, init) => {
    seen.push({ url, headers: new Headers(init?.headers) });
    const route = routes[url];
    return route ? route() : new Response('Not Found', { status: 404 });
  };
  return { fetch, seen };
}

async function setup(routes: Record<string, () => Response>) {
  const upstream = youtubeFake(routes);
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    fetchUpstream: upstream.fetch,
  });
  const { familyId, ownerToken } = (await (
    await app.request('/families', { method: 'POST' })
  ).json()) as { familyId: string; ownerToken: string };
  const lookup = (url: string, token: string | null = ownerToken) =>
    app.request(`/families/${familyId}/lookup?url=${encodeURIComponent(url)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  return { lookup, seen: upstream.seen };
}

const oembedUrl = (page: string) =>
  `https://www.youtube.com/oembed?url=${encodeURIComponent(page)}&format=json`;

describe('sync-core: lookup route', () => {
  test('should resolve a video through oEmbed', async () => {
    const { lookup } = await setup({
      [oembedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')]: () => Response.json(VIDEO_OEMBED),
    });
    const res = await lookup('https://youtu.be/dQw4w9WgXcQ?si=x');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      target: 'video',
      refId: 'dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      channelTitle: 'Rick Astley',
      thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    });
  });

  test('should resolve a playlist through oEmbed', async () => {
    const list = 'PLRqwX-V7Uu6ZiZxtDDRCi6uhfTH4FilpH';
    const { lookup } = await setup({
      [oembedUrl(`https://www.youtube.com/playlist?list=${list}`)]: () =>
        Response.json({ title: 'Coding Challenges', author_name: 'The Coding Train' }),
    });
    const res = await lookup(`https://www.youtube.com/playlist?list=${list}`);
    expect(await res.json()).toEqual({
      target: 'playlist',
      refId: list,
      title: 'Coding Challenges',
      channelTitle: 'The Coding Train',
    });
  });

  test('should resolve a handle to its canonical channel id with consent and UA headers', async () => {
    const { lookup, seen } = await setup({
      'https://www.youtube.com/@PBSKIDS': () => new Response(CHANNEL_HTML),
    });
    const res = await lookup('https://www.youtube.com/@PBSKIDS');
    expect(await res.json()).toEqual({
      target: 'channel',
      refId: CHANNEL_ID,
      title: 'PBS KIDS',
      thumbnailUrl: 'https://yt3.googleusercontent.com/abc=s900',
    });
    expect(seen.at(0)?.headers.get('Cookie')).toBe('SOCS=CAI');
    expect(seen.at(0)?.headers.get('User-Agent')).toContain('Mozilla/5.0');
  });

  test('should resolve a channel id link through the channel page', async () => {
    const { lookup } = await setup({
      [`https://www.youtube.com/channel/${CHANNEL_ID}`]: () => new Response(CHANNEL_HTML),
    });
    const res = await lookup(CHANNEL_ID);
    expect(((await res.json()) as { refId: string }).refId).toBe(CHANNEL_ID);
  });

  test('should drop a thumbnail from an unexpected host', async () => {
    const { lookup } = await setup({
      [oembedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')]: () =>
        Response.json({ ...VIDEO_OEMBED, thumbnail_url: 'https://evil.example/x.jpg' }),
    });
    const body = (await (await lookup('dQw4w9WgXcQ')).json()) as Record<string, unknown>;
    expect(body.thumbnailUrl).toBeUndefined();
  });

  test('should answer 422 for Shorts, garbage, unknown handles, and upstream failures', async () => {
    const { lookup, seen } = await setup({
      [oembedUrl('https://www.youtube.com/watch?v=aaaaaaaaaaa')]: () =>
        new Response('Bad Request', { status: 400 }),
      'https://www.youtube.com/@consentwall': () =>
        new Response('<html><title>Before you continue</title></html>'),
    });
    expect((await lookup('https://www.youtube.com/shorts/dQw4w9WgXcQ')).status).toBe(422);
    expect((await lookup('not a link')).status).toBe(422);
    expect(seen).toHaveLength(0);

    expect((await lookup('https://www.youtube.com/@nobodyhere')).status).toBe(422);
    expect((await lookup('https://www.youtube.com/@consentwall')).status).toBe(422);
    expect((await lookup('aaaaaaaaaaa')).status).toBe(422);
  });

  test('should survive an upstream network error', async () => {
    const app = createApp({
      store: createMemoryStore(),
      syncEndpoint: 'https://sync.example.com',
      signupProofBits: 0,
    signupProofBits: 0,
      fetchUpstream: () => Promise.reject(new Error('offline')),
    });
    const { familyId, ownerToken } = (await (
      await app.request('/families', { method: 'POST' })
    ).json()) as { familyId: string; ownerToken: string };
    const res = await app.request(`/families/${familyId}/lookup?url=dQw4w9WgXcQ`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    expect(res.status).toBe(422);
  });

  test('should require the owner token and a url', async () => {
    const { lookup } = await setup({});
    expect((await lookup('dQw4w9WgXcQ', null)).status).toBe(401);
    expect((await lookup('dQw4w9WgXcQ', 'wrong')).status).toBe(401);
    expect((await lookup('', undefined)).status).toBe(400);
  });
});
