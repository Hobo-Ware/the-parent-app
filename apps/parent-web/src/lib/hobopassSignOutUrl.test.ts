import { describe, expect, test } from 'bun:test';
import { hobopassSignOutUrl } from './hobopassSignOutUrl';

describe('hobopassSignOutUrl', () => {
  test('should send the parent to the sign-out page and back to the app', () => {
    const url = new URL(hobopassSignOutUrl('https://theparentapp.hoboware.dev/app/'));
    expect(url.origin).toBe('https://auth.hoboware.dev');
    expect(url.pathname).toBe('/sign-out');
    expect(url.searchParams.get('return_to')).toBe('https://theparentapp.hoboware.dev/app/');
  });

  test('should encode a return address that carries its own query', () => {
    const url = new URL(hobopassSignOutUrl('https://theparentapp.hoboware.dev/app/?a=1&b=2'));
    expect(url.searchParams.get('return_to')).toBe('https://theparentapp.hoboware.dev/app/?a=1&b=2');
  });
});
