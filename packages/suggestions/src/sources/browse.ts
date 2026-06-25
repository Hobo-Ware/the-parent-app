/**
 * Source: the full browsable pool, at the lowest weight. Keeps Discover a
 * complete feed to browse, while pack picks and related channels rank above
 * plain browse results. Approved items are removed by the safety filter.
 */
import { type SuggestionSource } from '../types';

export const browse: SuggestionSource = {
  name: 'browse',
  async list({ pool }) {
    return pool;
  },
};
