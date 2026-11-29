import { describe, expect, test } from 'bun:test';
import { viewFromPath, viewPath, type View } from './views';

describe('parent-web: views', () => {
  test('should round-trip every view through its path', () => {
    for (const view of ['requests', 'allowed', 'packages', 'pair'] as const satisfies readonly View[]) {
      expect(viewFromPath(viewPath(view))).toBe(view);
    }
  });

  test('should ignore a trailing slash', () => {
    expect(viewFromPath('/allowed/')).toBe('allowed');
  });

  test('should open Requests for the root and any unknown path', () => {
    expect(viewFromPath('/')).toBe('requests');
    expect(viewFromPath('/nope')).toBe('requests');
    expect(viewFromPath('')).toBe('requests');
  });
});
