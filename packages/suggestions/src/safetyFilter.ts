/**
 * Safety filter: dedupe candidates and, by default, drop anything already
 * approved so we never re-suggest it. Runs between the sources and the ranker.
 */
import { candidateId, type Candidate } from './types';

interface FilterInput {
  readonly items: readonly Candidate[];
  readonly approvedIds: ReadonlySet<string>;
  readonly includeApproved: boolean;
}

export function safetyFilter({ items, approvedIds, includeApproved }: FilterInput): readonly Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const candidate of items) {
    const id = candidateId(candidate);
    if (seen.has(id)) continue;
    seen.add(id);
    if (!includeApproved && approvedIds.has(id)) continue;
    out.push(candidate);
  }
  return out;
}
