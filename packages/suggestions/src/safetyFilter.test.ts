import { describe, expect, test } from 'bun:test';
import { candidateId, type Candidate } from './types';
import { safetyFilter } from './safetyFilter';

const make = (id: string): Candidate => ({
  id,
  kind: 'channel',
  title: id,
  channelTitle: id,
  thumbnailUrl: 'x',
  avatarUrl: 'x',
  meta: 'channel',
});

describe('suggestions: safetyFilter', () => {
  test('dedupes repeated candidates', () => {
    const a = make('a');
    const out = safetyFilter({ items: [a, a], approvedIds: new Set(), includeApproved: false });
    expect(out).toHaveLength(1);
  });

  test('drops approved candidates by default, keeps them when asked', () => {
    const a = make('a');
    const approvedIds = new Set([candidateId(a)]);
    expect(safetyFilter({ items: [a], approvedIds, includeApproved: false })).toHaveLength(0);
    expect(safetyFilter({ items: [a], approvedIds, includeApproved: true })).toHaveLength(1);
  });
});
