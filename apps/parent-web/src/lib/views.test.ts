import { describe, expect, test } from 'bun:test';
import { viewFromPath, viewPath, type View } from './views';

const VIEWS = ['requests', 'allowed', 'packages', 'pair'] as const satisfies readonly View[];

describe('parent-web: views', () => {
  test('should round-trip every view through its path', () => {
    for (const view of VIEWS) {
      expect(viewFromPath(viewPath(view))).toBe(view);
    }
  });

  test('should round-trip every view under the /app/ base', () => {
    for (const view of VIEWS) {
      expect(viewFromPath(viewPath(view, '/app/'), '/app/')).toBe(view);
    }
  });

  test('should put every view path under the base', () => {
    expect(viewPath('requests', '/app/')).toBe('/app/');
    expect(viewPath('allowed', '/app/')).toBe('/app/allowed');
    expect(viewPath('pair', '/app')).toBe('/app/pair');
  });

  test('should ignore a trailing slash', () => {
    expect(viewFromPath('/allowed/')).toBe('allowed');
    expect(viewFromPath('/app/allowed/', '/app/')).toBe('allowed');
  });

  test('should open Requests for the root and any unknown path', () => {
    expect(viewFromPath('/')).toBe('requests');
    expect(viewFromPath('/nope')).toBe('requests');
    expect(viewFromPath('')).toBe('requests');
    expect(viewFromPath('/allowed', '/app/')).toBe('requests');
  });
});
