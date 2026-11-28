import { describe, expect, test } from 'bun:test';
import { entryId, safeParseEntry } from '@the-parent-app/core/entry';
import { requestToEntry } from './requestToEntry';

describe('parent-web: requestToEntry', () => {
  test('should map a request to a valid parent-added YouTube entry', () => {
    const entry = requestToEntry(
      { target: 'channel', refId: 'UCrNnk0wFBnCS1awGjq_ijGQ', title: 'PBS KIDS' },
      42,
    );
    expect(safeParseEntry(entry)).toEqual(entry);
    expect(entryId(entry)).toBe('yt:channel:UCrNnk0wFBnCS1awGjq_ijGQ');
    expect(entry).toMatchObject({ addedBy: 'parent', addedAtMs: 42, title: 'PBS KIDS' });
  });
});
