import { describe, expect, test } from 'bun:test';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { splitRequests } from './splitRequests';

const request = (
  id: string,
  status: AccessRequest['status'],
  createdAtMs: number,
  decidedAtMs?: number,
): AccessRequest => ({ id, target: 'video', refId: id, title: id, status, createdAtMs, decidedAtMs });

describe('parent-web: splitRequests', () => {
  test('should list pending newest first and history by most recent decision', () => {
    const { pending, history } = splitRequests([
      request('p-old', 'pending', 1),
      request('denied-late', 'denied', 2, 50),
      request('p-new', 'pending', 9),
      request('approved-early', 'approved', 8, 10),
    ]);
    expect(pending.map((r) => r.id)).toEqual(['p-new', 'p-old']);
    expect(history.map((r) => r.id)).toEqual(['denied-late', 'approved-early']);
  });

  test('should handle an empty list', () => {
    expect(splitRequests([])).toEqual({ pending: [], history: [] });
  });
});
