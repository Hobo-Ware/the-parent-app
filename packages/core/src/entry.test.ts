import { describe, expect, test } from 'bun:test';
import { entryId, parseEntry, safeParseEntry, type WhitelistEntry } from './entry';

const meta = { title: 'x', addedAtMs: 0, addedBy: 'parent' };

describe('core: entry', () => {
  test('entryId is deterministic and kind-prefixed', () => {
    const e: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };
    expect(entryId(e)).toBe('yt:channel:abc');
    expect(entryId({ kind: 'website', urlPattern: 'https://x.com/*', ...meta })).toBe(
      'web:https://x.com/*',
    );
    expect(entryId({ kind: 'app', packageId: 'com.x', ...meta })).toBe('app:com.x');
    expect(entryId({ kind: 'contact', contactId: '+100', ...meta })).toBe('contact:+100');
    expect(entryId({ kind: 'domain', domain: 'x.com', ...meta })).toBe('domain:x.com');
  });

  test('schema accepts a valid entry', () => {
    const parsed = parseEntry({ kind: 'app', packageId: 'com.x', ...meta });
    expect(parsed.kind).toBe('app');
  });

  test('schema rejects an unknown kind and missing fields', () => {
    expect(safeParseEntry({ kind: 'magic', refId: 'x', ...meta })).toBeNull();
    expect(safeParseEntry({ kind: 'youtube', target: 'channel', ...meta })).toBeNull();
    expect(safeParseEntry({ kind: 'app', packageId: '', ...meta })).toBeNull();
  });
});
