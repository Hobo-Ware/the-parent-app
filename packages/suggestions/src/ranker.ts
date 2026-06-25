/**
 * Ranker: score candidates by which sources surfaced them (a candidate found by
 * more, higher-trust sources ranks higher) and sort deterministically.
 */
import { type Candidate, type ScoredCandidate } from './types';

const SOURCE_WEIGHTS: Record<string, number> = {
  'pack-matches': 10,
  'related-channels': 5,
};

export interface TaggedCandidate {
  readonly candidate: Candidate;
  readonly sources: ReadonlySet<string>;
}

export function rank(tagged: ReadonlyMap<string, TaggedCandidate>): readonly ScoredCandidate[] {
  const scored: ScoredCandidate[] = [...tagged.values()].map(({ candidate, sources }) => ({
    candidate,
    sources: [...sources],
    score: [...sources].reduce((total, name) => total + (SOURCE_WEIGHTS[name] ?? 1), 0),
  }));

  return scored.sort(
    (a, b) => b.score - a.score || a.candidate.title.localeCompare(b.candidate.title),
  );
}
