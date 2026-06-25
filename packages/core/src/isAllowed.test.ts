import { describe, expect, test } from 'bun:test';
import { emptyWhitelist, isAllowed, type Whitelist } from './isAllowed';

describe('core: isAllowed (default-deny)', () => {
  test('an empty whitelist allows nothing', () => {
    const whitelist = emptyWhitelist();
    expect(isAllowed(whitelist, 'yt:channel:anything')).toBe(false);
  });

  test('only explicitly allowed ids are allowed', () => {
    const whitelist: Whitelist = {
      allowed: new Set(['yt:channel:approved']),
    };
    expect(isAllowed(whitelist, 'yt:channel:approved')).toBe(true);
    expect(isAllowed(whitelist, 'yt:channel:unapproved')).toBe(false);
  });
});
