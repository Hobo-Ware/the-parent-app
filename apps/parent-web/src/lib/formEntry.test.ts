import { describe, expect, test } from 'bun:test';
import { entryId } from '@the-parent-app/core/entry';
import { draftToEntry, emptyDraft } from './formEntry';

describe('parent-web: draftToEntry', () => {
  test('incomplete drafts produce null', () => {
    expect(draftToEntry(emptyDraft(), 0)).toBeNull();
    expect(draftToEntry({ ...emptyDraft(), value: 'abc' }, 0)).toBeNull();
    expect(draftToEntry({ ...emptyDraft(), title: 'T' }, 0)).toBeNull();
  });

  test('a complete youtube draft maps to a valid entry', () => {
    const entry = draftToEntry(
      { kind: 'youtube', target: 'channel', value: 'abc', title: 'Sci Kids' },
      5,
    );
    if (!entry) throw new Error('expected an entry');
    expect(entryId(entry)).toBe('yt:channel:abc');
    expect(entry.addedAtMs).toBe(5);
  });

  test('non-youtube kinds map to their fields', () => {
    const domain = draftToEntry({ kind: 'domain', target: 'channel', value: 'x.com', title: 'X' }, 0);
    expect(domain && entryId(domain)).toBe('domain:x.com');
  });
});
