import { parseYouTubeRef } from '@the-parent-app/core/youtubeRef';
import {
  LookupResponseSchema,
  type LookupResponse,
} from '@the-parent-app/sync-protocol/messages';
import { extractChannelPage } from '@the-parent-app/youtube-curator/extractChannelPage';
import { parseOEmbed } from '@the-parent-app/youtube-curator/parseOEmbed';

export type UpstreamFetch = (url: string, init?: RequestInit) => Promise<Response>;

// SOCS=CAI declines the EU consent interstitial that otherwise replaces the page.
const CHANNEL_PAGE_HEADERS = {
  Cookie: 'SOCS=CAI',
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function fetchOk(fetch: UpstreamFetch, url: string, init?: RequestInit) {
  try {
    const res = await fetch(url, { ...init, redirect: 'follow' });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

async function lookupOEmbed(
  fetch: UpstreamFetch,
  target: 'video' | 'playlist',
  refId: string,
): Promise<LookupResponse | null> {
  const page =
    target === 'video'
      ? `https://www.youtube.com/watch?v=${refId}`
      : `https://www.youtube.com/playlist?list=${refId}`;
  const res = await fetchOk(
    fetch,
    `https://www.youtube.com/oembed?url=${encodeURIComponent(page)}&format=json`,
  );
  const info = parseOEmbed(await res?.json().catch(() => null));
  return info ? { target, refId, ...info } : null;
}

async function lookupChannelPage(fetch: UpstreamFetch, path: string) {
  const res = await fetchOk(fetch, `https://www.youtube.com/${path}`, {
    headers: CHANNEL_PAGE_HEADERS,
  });
  const page = extractChannelPage((await res?.text().catch(() => '')) ?? '');
  if (!page) return null;
  return {
    target: 'channel' as const,
    refId: page.channelId,
    title: page.title,
    thumbnailUrl: page.thumbnailUrl,
  };
}

export async function lookupYouTube({
  fetch,
  url,
}: {
  fetch: UpstreamFetch;
  url: string;
}): Promise<LookupResponse | null> {
  const ref = parseYouTubeRef(url);
  if (!ref) return null;

  const found =
    ref.target === 'handle'
      ? await lookupChannelPage(fetch, `@${encodeURIComponent(ref.handle)}`)
      : ref.target === 'channel'
        ? await lookupChannelPage(fetch, `channel/${ref.refId}`)
        : await lookupOEmbed(fetch, ref.target, ref.refId);

  const parsed = LookupResponseSchema.safeParse(found);
  return parsed.success ? parsed.data : null;
}
