import { type WhitelistEntry } from '@the-parent-app/core/entry';

export function entryThumbnail(entry: WhitelistEntry): string | null {
  if (entry.kind !== 'youtube' || entry.target !== 'video') return null;
  return `https://i.ytimg.com/vi/${encodeURIComponent(entry.refId)}/mqdefault.jpg`;
}
