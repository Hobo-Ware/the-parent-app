import { describe, expect, test } from 'bun:test';
import { isYouTubeShorts } from './isYouTubeShorts';

describe('core: isYouTubeShorts', () => {
  test.each([
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ', true],
    ['youtube.com/shorts/dQw4w9WgXcQ?feature=share', true],
    ['https://m.youtube.com/shorts/dQw4w9WgXcQ', true],
    ['https://www.youtube.com/@PBSKIDS/shorts', true],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', false],
    ['https://www.youtube.com/@shortsfan', false],
    ['https://evil.example/shorts/dQw4w9WgXcQ', false],
    ['', false],
  ])('should classify %p', (input, expected) => {
    expect(isYouTubeShorts(input)).toBe(expected);
  });
});
