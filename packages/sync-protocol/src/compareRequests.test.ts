import { describe, expect, test } from 'bun:test';
import { compareRequests } from './compareRequests';
import { type AccessRequest } from './messages';

const request = (id: string, status: AccessRequest['status'], createdAtMs: number) =>
  ({ id, target: 'video', refId: id, title: id, status, createdAtMs }) satisfies AccessRequest;

describe('sync-protocol: compareRequests', () => {
  test('should put pending first, then newest first, then by id', () => {
    const sorted = [
      request('old-denied', 'denied', 1),
      request('new-approved', 'approved', 9),
      request('old-pending', 'pending', 2),
      request('b-pending', 'pending', 5),
      request('a-pending', 'pending', 5),
    ].sort(compareRequests);

    expect(sorted.map((r) => r.id)).toEqual([
      'a-pending',
      'b-pending',
      'old-pending',
      'new-approved',
      'old-denied',
    ]);
  });
});
