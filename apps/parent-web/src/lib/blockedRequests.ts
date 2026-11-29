import { type BlockList } from '@the-parent-app/packs/blockLists';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';

const nameKey = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** A video or playlist request carries only its channel's name, not its id, so it matches by name. */
export function blockedRequests({
  requests,
  lists,
}: {
  requests: readonly AccessRequest[];
  lists: readonly BlockList[];
}): AccessRequest[] {
  const channels = lists.flatMap((list) => list.channels);
  const ids = new Set(channels.map((c) => c.channelId));
  const names = new Set(channels.flatMap((c) => [nameKey(c.name), nameKey(c.title)]).filter(Boolean));
  return requests.filter((request) => {
    if (request.status !== 'pending') return false;
    if (request.target === 'channel') return ids.has(request.refId) || names.has(nameKey(request.title));
    return request.channelTitle !== undefined && names.has(nameKey(request.channelTitle));
  });
}
