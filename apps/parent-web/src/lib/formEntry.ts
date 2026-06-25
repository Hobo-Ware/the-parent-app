/**
 * Pure mapping from the add-entry form's draft to a validated WhitelistEntry,
 * or null if the draft is incomplete. Kept out of the component so it is
 * testable on its own.
 */
import { type WhitelistEntry, type WhitelistEntryKind } from '@the-parent-app/core/entry';

export type YouTubeTarget = 'channel' | 'playlist' | 'video';

export interface EntryDraft {
  kind: WhitelistEntryKind;
  target: YouTubeTarget;
  value: string;
  title: string;
}

export function emptyDraft(): EntryDraft {
  return { kind: 'youtube', target: 'channel', value: '', title: '' };
}

export function draftToEntry(draft: EntryDraft, addedAtMs: number): WhitelistEntry | null {
  const title = draft.title.trim();
  const value = draft.value.trim();
  if (!title || !value) return null;

  const base = { title, addedAtMs, addedBy: 'parent' };
  switch (draft.kind) {
    case 'youtube':
      return { kind: 'youtube', target: draft.target, refId: value, ...base };
    case 'website':
      return { kind: 'website', urlPattern: value, ...base };
    case 'app':
      return { kind: 'app', packageId: value, ...base };
    case 'domain':
      return { kind: 'domain', domain: value, ...base };
    case 'contact':
      return { kind: 'contact', contactId: value, ...base };
  }
}

export const VALUE_LABEL: Record<WhitelistEntryKind, string> = {
  youtube: 'YouTube ID (channel / playlist / video id)',
  website: 'URL pattern (e.g. https://example.com/*)',
  app: 'App package id (e.g. com.example.app)',
  domain: 'Domain (e.g. example.com)',
  contact: 'Contact id (e.g. +15551234567)',
};
