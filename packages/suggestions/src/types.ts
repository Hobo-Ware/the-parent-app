/**
 * Suggestions pipeline contracts. PARENT ONLY - this whole package is
 * unreachable from any consumer bundle (boundary lint). The pipeline is
 * decomposed into single-responsibility parts (sources -> safety-filter ->
 * ranker -> orchestrator) so a new source drops in without touching the others.
 * See .agents/rules/product-principles.md §3 and the plan §3.5.
 */
import { entryId } from '@the-parent-app/core/entry';
import { candidateToEntry, type Candidate } from '@the-parent-app/youtube-curator/discover';

export type { Candidate };

export interface SuggestionContext {
  /** Whitelist entry ids already approved, so we never re-suggest them. */
  readonly approvedIds: ReadonlySet<string>;
  /** Available candidates to draw from (discovery fixtures now, API later). */
  readonly pool: readonly Candidate[];
}

export interface SuggestionSource {
  readonly name: string;
  list(context: SuggestionContext): Promise<readonly Candidate[]>;
}

export interface ScoredCandidate {
  readonly candidate: Candidate;
  readonly score: number;
  readonly sources: readonly string[];
}

/** The whitelist id a candidate would map to - the key for dedupe + approved checks. */
export function candidateId(candidate: Candidate): string {
  return entryId(candidateToEntry(candidate, 0));
}
