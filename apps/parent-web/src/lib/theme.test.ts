import { describe, expect, test } from 'bun:test';
import { parseTheme, THEMES } from './theme';

describe('parent-web: theme', () => {
  test('valid themes parse to themselves', () => {
    for (const theme of THEMES) expect(parseTheme(theme)).toBe(theme);
  });

  test('unknown or missing values fall back to system', () => {
    expect(parseTheme(null)).toBe('system');
    expect(parseTheme('neon')).toBe('system');
    expect(parseTheme('')).toBe('system');
  });
});
