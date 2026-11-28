import { describe, expect, test } from 'bun:test';
import { parseOEmbed } from './parseOEmbed';

const videoOEmbed = {
  title: 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
  author_name: 'Rick Astley',
  author_url: 'https://www.youtube.com/@RickAstleyYT',
  type: 'video',
  height: 113,
  width: 200,
  version: '1.0',
  provider_name: 'YouTube',
  provider_url: 'https://www.youtube.com/',
  thumbnail_height: 360,
  thumbnail_width: 480,
  thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  html: '<iframe></iframe>',
};

describe('youtube-curator: parseOEmbed', () => {
  test('should map a video oEmbed body', () => {
    expect(parseOEmbed(videoOEmbed)).toEqual({
      title: 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
      channelTitle: 'Rick Astley',
      thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    });
  });

  test('should keep the title when the optional fields are missing or malformed', () => {
    expect(parseOEmbed({ title: 'Coding Challenges', author_name: 7, thumbnail_url: null })).toEqual({
      title: 'Coding Challenges',
    });
  });

  test('should return null without a title', () => {
    for (const body of [null, 'Bad Request', {}, { title: '' }, { title: '   ' }, []]) {
      expect(parseOEmbed(body)).toBeNull();
    }
  });
});
