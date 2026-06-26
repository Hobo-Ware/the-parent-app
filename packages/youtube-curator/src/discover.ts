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
  /** YouTube-style display extras (optional; populated by real/fixture sources). */
  readonly durationLabel?: string;
  readonly stats?: string;
  readonly category?: string;
}

export const CATEGORIES: readonly string[] = ['All', 'Learning', 'Music', 'Stories', 'Calm'];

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
  category: string,
  durationLabel: string,
  stats: string,
];

const ROWS: readonly FixtureRow[] = [
  ['numberblocks-s1', 'channel', 'Numberblocks', 'Numberblocks', 'Learning', '', '2.1M subscribers'],
  ['msrachel-words', 'video', 'First Words & Songs for Toddlers', 'Ms Rachel', 'Learning', '18:24', '12M views · 2 weeks ago'],
  ['storybots-space', 'video', 'How Do Planets Form? | StoryBots', 'StoryBots', 'Learning', '4:02', '3.4M views · 1 year ago'],
  ['sci-show-kids', 'channel', 'SciShow Kids', 'SciShow Kids', 'Learning', '', '900K subscribers'],
  ['blippi-museum', 'video', 'Blippi Visits a Science Museum', 'Blippi', 'Stories', '22:10', '58M views · 3 years ago'],
  ['nat-geo-littles', 'playlist', 'Tiny Creatures, Big World', 'Nat Geo Kids', 'Stories', '', '24 videos'],
  ['kurzgesagt-kids', 'video', 'What Is the Sun? (for kids)', 'In a Nutshell', 'Learning', '6:48', '4.1M views · 5 months ago'],
  ['art-for-kids', 'channel', 'Art for Kids Hub', 'Art for Kids Hub', 'Stories', '', '6M subscribers'],
  ['piano-lullaby', 'video', 'Calm Piano for Quiet Time', 'Gentle Music', 'Calm', '1:02:00', '8.9M views · 1 month ago'],
  ['cosmic-kids-yoga', 'video', 'Cosmic Kids Yoga Adventure', 'Cosmic Kids', 'Calm', '24:30', '20M views · 4 years ago'],
  ['nursery-rhymes', 'video', 'Twinkle Twinkle & More', 'Little Baby Bum', 'Music', '32:11', '120M views · 6 years ago'],
  ['classic-tales', 'playlist', 'Bedtime Fairy Tales', 'Storyline Online', 'Stories', '', '18 videos'],
];

const FIXTURES: readonly Candidate[] = ROWS.map(
  ([id, kind, title, channelTitle, category, durationLabel, stats]) => ({
    id,
    kind,
    title,
    channelTitle,
    category,
    durationLabel: durationLabel || undefined,
    stats,
    meta: kind,
    thumbnailUrl: thumb(id),
    avatarUrl: avatar(channelTitle),
  }),
);

/** Suggestions surfaced to the parent. Fixture-backed in Phase 3. */
export async function discoverSuggestions(): Promise<readonly Candidate[]> {
  return FIXTURES;
}
