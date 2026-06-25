import { describe, expect, test } from 'bun:test';
import { entryId } from '@the-parent-app/core/entry';
import { candidateToEntry, discoverSuggestions, type Candidate } from './discover';

const candidate: Candidate = {
  id: 'abc',
  kind: 'channel',
  title: 'Science for Kids',
  channelTitle: 'SciShow Kids',
  thumbnailUrl: 'https://example.com/t.jpg',
  avatarUrl: 'https://example.com/a.jpg',
  meta: 'Channel',
};

describe('youtube-curator: discovery', () => {
  test('candidateToEntry maps to a valid whitelist entry', () => {
    const entry = candidateToEntry(candidate, 7);
    expect(entryId(entry)).toBe('yt:channel:abc');
    expect(entry.title).toBe('Science for Kids');
    expect(entry.addedAtMs).toBe(7);
  });

  test('discoverSuggestions returns candidates with renderable fields', async () => {
    const suggestions = await discoverSuggestions();
    expect(suggestions.length).toBeGreaterThan(0);
    for (const c of suggestions) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.thumbnailUrl.startsWith('http')).toBe(true);
    }
  });
});
