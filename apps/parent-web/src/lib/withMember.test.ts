import { describe, expect, it } from 'bun:test';
import { withMember } from './withMember';

describe('util: withMember', () => {
  it('should return a new set with the member added', () => {
    const before: ReadonlySet<string> = new Set(['a']);
    const after = withMember(before, 'b', true);

    expect([...after]).toEqual(['a', 'b']);
    expect([...before]).toEqual(['a']);
  });

  it('should return a new set without the member when switched off', () => {
    const before: ReadonlySet<string> = new Set(['a', 'b']);
    const after = withMember(before, 'a', false);

    expect([...after]).toEqual(['b']);
    expect([...before]).toEqual(['a', 'b']);
  });

  it('should leave the members alone when the state already matches', () => {
    expect([...withMember(new Set(['a']), 'a', true)]).toEqual(['a']);
    expect([...withMember(new Set(['a']), 'z', false)]).toEqual(['a']);
  });
});
