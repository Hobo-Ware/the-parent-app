/**
 * Orchestrator: runs the sources in parallel, dedupes + tags each candidate
 * with the sources that surfaced it, applies the safety filter, and ranks.
 * Adding a source is a one-line change to SOURCES; nothing else moves.
 */
import { relatedChannels } from './sources/relatedChannels';
import { packMatches } from './sources/packMatches';
import { browse } from './sources/browse';
import { safetyFilter } from './safetyFilter';
import { rank, type TaggedCandidate } from './ranker';
import { candidateId, type ScoredCandidate, type SuggestionContext, type SuggestionSource } from './types';

const SOURCES: readonly SuggestionSource[] = [packMatches, relatedChannels, browse];

export interface SuggestOptions {
  readonly includeApproved?: boolean;
}

export async function suggest(
  context: SuggestionContext,
  options: SuggestOptions = {},
): Promise<readonly ScoredCandidate[]> {
  const includeApproved = options.includeApproved ?? false;

  const perSource = await Promise.all(
    SOURCES.map(async (source) => ({
      name: source.name,
      items: safetyFilter({
        items: await source.list(context),
        approvedIds: context.approvedIds,
        includeApproved,
      }),
    })),
  );

  const tagged = new Map<string, { candidate: TaggedCandidate['candidate']; sources: Set<string> }>();
  for (const { name, items } of perSource) {
    for (const candidate of items) {
      const id = candidateId(candidate);
      const existing = tagged.get(id);
      if (existing) existing.sources.add(name);
      else tagged.set(id, { candidate, sources: new Set([name]) });
    }
  }

  return rank(tagged);
}
