import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { type StarterChannel } from '@the-parent-app/packs/starterPacks';
import { requestToEntry } from './requestToEntry';

export function starterEntry(channel: StarterChannel, addedAtMs: number): WhitelistEntry {
  return requestToEntry({ target: 'channel', refId: channel.channelId, title: channel.name }, addedAtMs);
}
