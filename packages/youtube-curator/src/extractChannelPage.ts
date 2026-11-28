export interface ChannelPage {
  readonly channelId: string;
  readonly title: string;
  readonly thumbnailUrl?: string;
}

const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const CANONICAL = /<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/;
const EXTERNAL_ID = /"externalId":"(UC[A-Za-z0-9_-]{22})"/;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
};

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (match, name: string) => ENTITIES[name] ?? match);
}

function metaProperty(html: string, property: string): string | null {
  const tags = html.match(new RegExp(`<meta[^>]+property="${property}"[^>]*>`));
  const content = tags?.[0].match(/content="([^"]*)"/)?.[1];
  const decoded = content ? decodeEntities(content).trim() : '';
  return decoded || null;
}

export function extractChannelPage(html: string): ChannelPage | null {
  const channelId = html.match(CANONICAL)?.[1] ?? html.match(EXTERNAL_ID)?.[1];
  if (!channelId || !CHANNEL_ID.test(channelId)) return null;

  const title = metaProperty(html, 'og:title');
  if (!title) return null;

  const thumbnailUrl = metaProperty(html, 'og:image') ?? undefined;
  return thumbnailUrl ? { channelId, title, thumbnailUrl } : { channelId, title };
}
