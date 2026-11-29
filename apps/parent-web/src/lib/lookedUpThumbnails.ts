import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { ThumbnailUrlSchema, type LookupResponse } from '@the-parent-app/sync-protocol/messages';

export type ThumbnailMap = Readonly<Record<string, string>>;

export interface ThumbnailStorage {
  read(): string | null;
  write(value: string): void;
}

type Lookup = (url: string) => Promise<LookupResponse | null>;

/** A channel or playlist has no thumbnail URL we can build from its id, so its picture comes from a lookup. */
export function entryLookupUrl(entry: WhitelistEntry): string | null {
  if (entry.kind !== 'youtube') return null;
  const id = encodeURIComponent(entry.refId);
  if (entry.target === 'channel') return `https://www.youtube.com/channel/${id}`;
  if (entry.target === 'playlist') return `https://www.youtube.com/playlist?list=${id}`;
  return null;
}

export function readThumbnails(storage: ThumbnailStorage): ThumbnailMap {
  try {
    const parsed: unknown = JSON.parse(storage.read() ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).flatMap(([id, url]) => {
        const safe = ThumbnailUrlSchema.parse(url);
        return safe ? [[id, safe]] : [];
      }),
    );
  } catch {
    return {};
  }
}

export async function lookUpMissingThumbnails({
  entries,
  known,
  lookup,
}: {
  entries: readonly WhitelistEntry[];
  known: ThumbnailMap;
  lookup: Lookup;
}): Promise<ThumbnailMap> {
  const missing = entries.flatMap((entry) => {
    const url = entryLookupUrl(entry);
    const id = entryId(entry);
    return url && !known[id] ? [{ id, url }] : [];
  });
  const found = await Promise.all(
    missing.map(async ({ id, url }) => {
      const result = await lookup(url).catch(() => null);
      const safe = ThumbnailUrlSchema.parse(result?.thumbnailUrl);
      return safe ? ([id, safe] as const) : null;
    }),
  );
  return Object.fromEntries(found.filter((pair) => pair !== null));
}
