import { describe, expect, test } from 'bun:test';
import { parentLinkUrl, readParentCode } from './parentFragment';

describe('parent-web: parentFragment', () => {
  test('should build a link whose fragment carries the code', () => {
    const url = parentLinkUrl('https://the-parent-app.hoboware.workers.dev', 'abc_DEF-1');
    expect(url).toBe('https://the-parent-app.hoboware.workers.dev/#parent=abc_DEF-1');
    expect(new URL(url).hash).toBe('#parent=abc_DEF-1');
  });

  test.each([
    ['#parent=abc_DEF-1', 'abc_DEF-1'],
    ['https://x.example/#parent=abc', 'abc'],
    ['  abc_DEF-1  ', 'abc_DEF-1'],
    ['', null],
    ['#parent=', null],
    ['#other=abc', null],
    ['abc def', null],
  ])('should read %p', (input, expected) => {
    expect(readParentCode(input)).toBe(expected);
  });
});
