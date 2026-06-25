/**
 * Source: channels related to what the parent already approved, plus standalone
 * channels worth considering. A heuristic stand-in until the YouTube Data API
 * relation graph is wired in.
 */
import { candidateId, type SuggestionSource } from '../types';

export const relatedChannels: SuggestionSource = {
  name: 'related-channels',
  async list({ pool, approvedIds }) {
    const approvedChannelTitles = new Set(
      pool.filter((c) => approvedIds.has(candidateId(c))).map((c) => c.channelTitle),
    );
    return pool.filter(
      (c) => c.kind === 'channel' || approvedChannelTitles.has(c.channelTitle),
    );
  },
};
