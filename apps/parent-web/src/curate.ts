/**
 * Curator surface. Unlike the child, the parent app is allowed to import
 * curator-only packages (discovery, suggestions). This import is the legal
 * counterpart to the one the boundary lint forbids in the child app.
 */
import { emptyWhitelist, type Whitelist } from '@the-parent-app/core/whitelist';
import {
  placeholderCandidates,
  type Candidate,
} from '@the-parent-app/youtube-curator';

export function suggestionsForReview(): readonly Candidate[] {
  return placeholderCandidates();
}

export function startingWhitelist(): Whitelist {
  return emptyWhitelist();
}
