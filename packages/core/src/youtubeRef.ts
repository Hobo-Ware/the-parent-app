/** Shorts are banned outright and Mix (RD) playlists change on their own, so both parse to null. */
export type YouTubeRef =
  | { readonly target: 'video' | 'channel' | 'playlist'; readonly refId: string }
  | { readonly target: 'handle'; readonly handle: string };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const PLAYLIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
const HANDLE = /^[A-Za-z0-9._-]{3,30}$/;

const YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
]);
const SHORT_HOSTS: ReadonlySet<string> = new Set(['youtu.be', 'www.youtu.be']);

const video = (id: string | null | undefined): YouTubeRef | null =>
  id && VIDEO_ID.test(id) ? { target: 'video', refId: id } : null;

const channel = (id: string | null | undefined): YouTubeRef | null =>
  id && CHANNEL_ID.test(id) ? { target: 'channel', refId: id } : null;

const playlist = (id: string | null | undefined): YouTubeRef | null =>
  id && PLAYLIST_ID.test(id) && !id.startsWith('RD') ? { target: 'playlist', refId: id } : null;

function handle(raw: string): YouTubeRef | null {
  const name = raw.startsWith('@') ? raw.slice(1) : raw;
  const decoded = safeDecode(name);
  return decoded && HANDLE.test(decoded) ? { target: 'handle', handle: decoded } : null;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function toUrl(input: string): URL | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

function parseYouTubePath(url: URL): YouTubeRef | null {
  const [first, second] = url.pathname.split('/').filter(Boolean);
  if (!first) return null;
  if (first.startsWith('@')) return second === 'shorts' ? null : handle(first);

  switch (first) {
    case 'watch':
      return video(url.searchParams.get('v'));
    case 'embed':
    case 'live':
    case 'v':
      return video(second);
    case 'playlist':
      return playlist(url.searchParams.get('list'));
    case 'channel':
      return channel(second);
    default:
      return null;
  }
}

export function parseYouTubeRef(input: string): YouTubeRef | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  const bare = video(trimmed) ?? channel(trimmed);
  if (bare) return bare;
  if (trimmed.startsWith('@')) return handle(trimmed);

  const url = toUrl(trimmed);
  if (!url) return null;
  const host = url.hostname.toLowerCase();

  if (SHORT_HOSTS.has(host)) return video(url.pathname.split('/').filter(Boolean).at(0));
  if (YOUTUBE_HOSTS.has(host)) return parseYouTubePath(url);
  return null;
}
