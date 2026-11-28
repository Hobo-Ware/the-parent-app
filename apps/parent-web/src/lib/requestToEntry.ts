import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { type AccessRequestTarget } from '@the-parent-app/sync-protocol/messages';

export function requestToEntry(
  item: { readonly target: AccessRequestTarget; readonly refId: string; readonly title: string },
  addedAtMs: number,
): WhitelistEntry {
  return {
    kind: 'youtube',
    target: item.target,
    refId: item.refId,
    title: item.title,
    addedAtMs,
    addedBy: 'parent',
  };
}
