/**
 * Curator-only surface (discovery). This package may be imported by parent
 * apps only; consumer apps are blocked from importing it by the boundary lint
 * in eslint.config.mjs. See .agents/rules/product-principles.md §3.
 *
 * Stub for Phase 0 — real YouTube Data API curation lands in Phase 3.
 */

export interface Candidate {
  readonly id: string;
  readonly title: string;
}

export function placeholderCandidates(): readonly Candidate[] {
  return [];
}
