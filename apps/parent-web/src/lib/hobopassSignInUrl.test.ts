import { describe, expect, test } from 'bun:test';
import { hobopassSignInUrl } from './hobopassSignInUrl';

describe('hobopassSignInUrl', () => {
  test('should send the parent back to the app after signing in', () => {
    const url = new URL(hobopassSignInUrl('https://theparentapp.hoboware.dev/app/'));
    expect(url.origin).toBe('https://auth.hoboware.dev');
    expect(url.searchParams.get('return_to')).toBe('https://theparentapp.hoboware.dev/app/');
  });

  test('should encode a return address that carries its own query', () => {
    const url = new URL(hobopassSignInUrl('https://theparentapp.hoboware.dev/app/?a=1&b=2'));
    expect(url.searchParams.get('return_to')).toBe('https://theparentapp.hoboware.dev/app/?a=1&b=2');
  });
});
