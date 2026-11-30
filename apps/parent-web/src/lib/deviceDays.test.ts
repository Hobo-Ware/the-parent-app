import { describe, expect, test } from 'bun:test';
import { activeLabel, pairedLabel, utcDay } from './deviceDays';

describe('parent-web: deviceDays', () => {
  test('should say how many days ago a phone was active', () => {
    expect(activeLabel('2026-11-30', '2026-11-30')).toBe('Active today');
    expect(activeLabel('2026-11-29', '2026-11-30')).toBe('Active yesterday');
    expect(activeLabel('2026-11-20', '2026-11-30')).toBe('Active 10 days ago');
    expect(activeLabel('2026-12-01', '2026-11-30')).toBe('Active today');
  });

  test('should show the paired date, with the year only when it differs', () => {
    expect(pairedLabel('2026-11-29', '2026-11-30')).toBe('Paired Nov 29');
    expect(pairedLabel('2025-12-31', '2026-01-02')).toBe('Paired Dec 31, 2025');
  });

  test('should use the UTC day the server uses', () => {
    expect(utcDay(Date.parse('2026-11-30T23:30:00Z'))).toBe('2026-11-30');
  });
});
