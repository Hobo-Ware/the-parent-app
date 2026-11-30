import { describe, expect, test } from 'bun:test';
import { watchDuration, watchShares } from './watchShares';

const channel = (id: string, seconds: number) => ({ channelId: id, channelTitle: `Channel ${id}`, seconds });

describe('parent-web: watchShares', () => {
  test('should give each channel its share of the total, most watched first', () => {
    const { totalSeconds, rows } = watchShares([channel('b', 100), channel('a', 300)], 5);
    expect(totalSeconds).toBe(400);
    expect(rows.map((r) => [r.channelId, r.percent])).toEqual([
      ['a', 75],
      ['b', 25],
    ]);
  });

  test('should fold the rest into one row when there are more channels than slots', () => {
    const rows = watchShares(
      [channel('a', 50), channel('b', 20), channel('c', 15), channel('d', 10), channel('e', 5)],
      3,
    ).rows;
    expect(rows.map((r) => [r.channelId, r.title, r.seconds])).toEqual([
      ['a', 'Channel a', 50],
      ['b', 'Channel b', 20],
      [null, '3 other channels', 30],
    ]);
  });

  test('should show nothing when nothing was watched', () => {
    expect(watchShares([], 5)).toEqual({ totalSeconds: 0, rows: [] });
    expect(watchShares([channel('a', 0)], 5)).toEqual({ totalSeconds: 0, rows: [] });
  });
});

describe('parent-web: watchDuration', () => {
  test('should read as minutes, then hours and minutes', () => {
    expect(watchDuration(20)).toBe('under 1m');
    expect(watchDuration(600)).toBe('10m');
    expect(watchDuration(3600)).toBe('1h');
    expect(watchDuration(5 * 3600 + 20 * 60)).toBe('5h 20m');
  });
});
