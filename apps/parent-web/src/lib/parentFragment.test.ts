import { describe, expect, test } from 'bun:test';
import { parentLinkUrl, readParentCode } from './parentFragment';

describe('parent-web: parentFragment', () => {
  test('should build a link whose fragment carries the code', () => {
    const url = parentLinkUrl('https://the-parent-app.hoboware.workers.dev', 'abc_DEF-1');
    expect(url).toBe('https://the-parent-app.hoboware.workers.dev/#parent=abc_DEF-1');
    expect(new URL(url).hash).toBe('#parent=abc_DEF-1');
  });

  test('should keep the link inside the app when the app lives under a path', () => {
    const url = parentLinkUrl('https://theparentapp.hoboware.dev/app/', 'abc');
    expect(url).toBe('https://theparentapp.hoboware.dev/app/#parent=abc');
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
