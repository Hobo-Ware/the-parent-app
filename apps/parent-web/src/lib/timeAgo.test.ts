import { describe, expect, test } from 'bun:test';
import { timeAgo } from './timeAgo';

const NOW = 1_000_000_000_000;
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('parent-web: timeAgo', () => {
  test.each([
    [0, 'just now'],
    [59 * 1000, 'just now'],
    [MIN, '1 minute ago'],
    [5 * MIN + 30 * 1000, '5 minutes ago'],
    [HOUR, '1 hour ago'],
    [23 * HOUR, '23 hours ago'],
    [DAY, '1 day ago'],
    [6 * DAY, '6 days ago'],
    [7 * DAY, '1 week ago'],
    [29 * DAY, '4 weeks ago'],
    [30 * DAY, '1 month ago'],
    [400 * DAY, '1 year ago'],
  ])('should describe %p ms ago as %p', (elapsed, expected) => {
    expect(timeAgo(NOW - elapsed, NOW)).toBe(expected);
  });

  test('should treat a timestamp from the future as just now', () => {
    expect(timeAgo(NOW + HOUR, NOW)).toBe('just now');
  });
});
