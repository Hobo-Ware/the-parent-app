/**
 * Source: editor-curated starter picks - a stand-in for the future Curator
 * Packs marketplace (plan §3, tool 6). Highest-trust suggestions.
 */
import { type SuggestionSource } from '../types';

const STARTER_PICK_IDS = new Set([
  'numberblocks-s1',
  'msrachel-words',
  'sci-show-kids',
  'art-for-kids',
]);

export const packMatches: SuggestionSource = {
  name: 'pack-matches',
  async list({ pool }) {
    return pool.filter((c) => STARTER_PICK_IDS.has(c.id));
  },
};
