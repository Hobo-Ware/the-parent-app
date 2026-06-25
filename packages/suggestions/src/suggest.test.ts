import { describe, expect, test } from 'bun:test';
import { candidateId, type Candidate } from './types';
import { suggest } from './suggest';

function candidate(id: string, kind: Candidate['kind'], channelTitle: string): Candidate {
  return {
    id,
    kind,
    title: id,
    channelTitle,
    thumbnailUrl: `https://x/${id}.jpg`,
    avatarUrl: `https://x/${id}-a.jpg`,
    meta: kind,
  };
}

const pool: readonly Candidate[] = [
  candidate('numberblocks-s1', 'channel', 'Numberblocks'),
  candidate('sci-show-kids', 'channel', 'SciShow Kids'),
  candidate('msrachel-words', 'video', 'Ms Rachel'),
  candidate('random-vid', 'video', 'Random Channel'),
];

describe('suggestions: orchestrator', () => {
  test('excludes already-approved candidates by default', async () => {
    const approvedIds = new Set([candidateId(pool[0] as Candidate)]);
    const result = await suggest({ approvedIds, pool });
    expect(result.map((s) => s.candidate.id)).not.toContain('numberblocks-s1');
  });

  test('higher-trust sources rank above plain browse results', async () => {
    const result = await suggest({ approvedIds: new Set(), pool });
    const ids = result.map((s) => s.candidate.id);
    // numberblocks-s1 and sci-show-kids are pack picks AND channels AND browse
    // (three sources), so both rank above msrachel-words (pack + browse).
    expect(new Set(ids.slice(0, 2))).toEqual(new Set(['numberblocks-s1', 'sci-show-kids']));
    expect(ids.indexOf('msrachel-words')).toBe(2);
    const sci = result.find((s) => s.candidate.id === 'sci-show-kids');
    expect(sci?.sources.length).toBe(3);
  });

  test('browse-only candidates still appear, ranked last', async () => {
    const result = await suggest({ approvedIds: new Set(), pool });
    const ids = result.map((s) => s.candidate.id);
    expect(ids).toContain('random-vid');
    expect(ids.at(-1)).toBe('random-vid');
  });

  test('includeApproved surfaces approved items again (for a combined view)', async () => {
    const approvedIds = new Set([candidateId(pool[1] as Candidate)]);
    const result = await suggest({ approvedIds, pool }, { includeApproved: true });
    expect(result.map((s) => s.candidate.id)).toContain('sci-show-kids');
  });
});
