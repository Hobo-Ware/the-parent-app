import { describe, expect, test } from 'bun:test';
import { entryId, type WhitelistEntry } from './entry';
import {
  addEntry,
  emptyWhitelist,
  fromEntries,
  isAllowed,
  isEntryAllowed,
  listEntries,
  removeEntry,
} from './whitelist';

const meta = { title: 'Approved', addedAtMs: 1, addedBy: 'parent' };
const channel: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };
const video: WhitelistEntry = { kind: 'youtube', target: 'video', refId: 'xyz', ...meta };

describe('core: whitelist (default-deny invariants)', () => {
  test('an empty whitelist allows nothing', () => {
    const wl = emptyWhitelist();
    expect(listEntries(wl)).toHaveLength(0);
    expect(isAllowed(wl, entryId(channel))).toBe(false);
    expect(isEntryAllowed(wl, channel)).toBe(false);
  });

  test('only explicitly added entries are allowed', () => {
    const wl = addEntry(emptyWhitelist(), channel);
    expect(isEntryAllowed(wl, channel)).toBe(true);
    expect(isEntryAllowed(wl, video)).toBe(false);
  });

  test('add is immutable (does not mutate the input)', () => {
    const before = emptyWhitelist();
    const after = addEntry(before, channel);
    expect(before.entries.size).toBe(0);
    expect(after.entries.size).toBe(1);
  });

  test('remove revokes access', () => {
    const wl = addEntry(emptyWhitelist(), channel);
    const revoked = removeEntry(wl, entryId(channel));
    expect(isEntryAllowed(revoked, channel)).toBe(false);
  });

  test('adding the same entry twice is idempotent', () => {
    const wl = addEntry(addEntry(emptyWhitelist(), channel), channel);
    expect(wl.entries.size).toBe(1);
  });

  test('no id outside the whitelist is ever allowed', () => {
    const wl = fromEntries([channel, video]);
    const allowedIds = new Set(listEntries(wl).map(entryId));
    for (const probe of ['yt:channel:abc', 'yt:video:xyz', 'app:com.evil', 'domain:evil.com']) {
      expect(isAllowed(wl, probe)).toBe(allowedIds.has(probe));
    }
  });
});
