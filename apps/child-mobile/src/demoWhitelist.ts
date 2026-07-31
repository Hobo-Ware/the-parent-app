/**
 * Demo data so the locked grid + player render on a simulator without a running
 * Sync Core. The real app builds its whitelist via createChildSession (pull +
 * verify); this just seeds a few approved videos for UI work. Reuses the shared
 * core (Principle 6) to prove it runs unchanged on React Native.
 *
 * WARNING: these are real, playable YouTube ids and the titles do not describe
 * them. Nothing here was approved by a parent, so this must never be reachable
 * from a release build - App.tsx gates the entry point on __DEV__. Do not wire it
 * into a fallback path (product-principles.md §1).
 */
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { fromEntries, type Whitelist } from '@the-parent-app/core/whitelist';

const DEMO_VIDEOS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'K6DSMZ8b3LE', title: 'Counting with Numberblocks' },
  { id: 'XqZsoesa55w', title: 'Sing-along: Animals of the World' },
  { id: 'eaQYM6mPkjA', title: 'How Plants Grow, Explained for Kids' },
  { id: 'tgbNymZ7vqY', title: 'Quiet Time Piano for Calm Afternoons' },
  { id: 'ZbZSe6N_BXs', title: 'Bedtime Fairy Tales: The Little Star' },
  { id: 'kJQP7kiw5Fk', title: 'Cosmic Kids Yoga Adventure' },
];

export function demoWhitelist(): Whitelist {
  const entries: WhitelistEntry[] = DEMO_VIDEOS.map((video) => ({
    kind: 'youtube',
    target: 'video',
    refId: video.id,
    title: video.title,
    addedAtMs: 0,
    addedBy: 'parent',
  }));
  return fromEntries(entries);
}
