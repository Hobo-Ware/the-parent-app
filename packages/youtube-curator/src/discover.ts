/**
 * Curator-only discovery. The parent browses a YouTube-style feed of candidates
 * and approves the ones they want; nothing here is ever reachable from a
 * consumer (child) bundle - the boundary lint forbids the import. See
 * .agents/rules/product-principles.md §3.
 *
 * Phase 3 backs this with clearly-labelled fixtures so the browse-and-approve
 * experience is real. The managed YouTube Data API source (with caching +
 * Packs-first discovery, §3.1 of the plan) swaps in behind the same shape.
 */
import { type WhitelistEntry } from '@the-parent-app/core/entry';

export type CandidateKind = 'channel' | 'video' | 'playlist';

export interface Candidate {
  readonly id: string;
  readonly kind: CandidateKind;
  readonly title: string;
  readonly channelTitle: string;
  readonly thumbnailUrl: string;
  readonly avatarUrl: string;
  readonly meta: string;
}

export function candidateToEntry(candidate: Candidate, addedAtMs: number): WhitelistEntry {
  return {
    kind: 'youtube',
    target: candidate.kind,
    refId: candidate.id,
    title: candidate.title,
    addedAtMs,
    addedBy: 'parent',
  };
}

const thumb = (seed: string) => `https://picsum.photos/seed/${seed}/320/180`;
const avatar = (seed: string) => `https://picsum.photos/seed/${seed}-ch/64`;

type FixtureRow = readonly [
  id: string,
  kind: CandidateKind,
  title: string,
  channelTitle: string,
  meta: string,
];

const ROWS: readonly FixtureRow[] = [
  ['numberblocks-s1', 'channel', 'Numberblocks', 'Numberblocks', 'Channel · 2.1M subscribers'],
  ['msrachel-words', 'video', 'First Words & Songs for Toddlers', 'Ms Rachel', 'Video · 18:24'],
  ['storybots-space', 'video', 'How Do Planets Form? | StoryBots', 'StoryBots', 'Video · 4:02'],
  ['sci-show-kids', 'channel', 'SciShow Kids', 'SciShow Kids', 'Channel · 900K subscribers'],
  ['blippi-museum', 'video', 'Blippi Visits a Science Museum', 'Blippi', 'Video · 22:10'],
  ['nat-geo-littles', 'playlist', 'Tiny Creatures, Big World', 'Nat Geo Kids', 'Playlist · 24 videos'],
  ['kurzgesagt-kids', 'video', 'What Is the Sun? (for kids)', 'In a Nutshell', 'Video · 6:48'],
  ['art-for-kids', 'channel', 'Art for Kids Hub', 'Art for Kids Hub', 'Channel · 6M subscribers'],
  ['piano-lullaby', 'video', 'Calm Piano for Quiet Time', 'Gentle Music', 'Video · 1:02:00'],
];

const FIXTURES: readonly Candidate[] = ROWS.map(([id, kind, title, channelTitle, meta]) => ({
  id,
  kind,
  title,
  channelTitle,
  meta,
  thumbnailUrl: thumb(id),
  avatarUrl: avatar(channelTitle),
}));

/** Suggestions surfaced to the parent. Fixture-backed in Phase 3. */
export async function discoverSuggestions(): Promise<readonly Candidate[]> {
  return FIXTURES;
}
