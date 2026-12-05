import { describe, expect, test } from 'bun:test';
import { routeRequest } from './routeRequest';

const route = (url: string) => routeRequest(new URL(url));

describe('sync-core: routeRequest', () => {
  test('should send every API path to the API on both hosts', () => {
    expect(route('https://theparentapp.hoboware.dev/families/abc/bundle')).toEqual({ kind: 'api' });
    expect(route('https://the-parent-app.hoboware.workers.dev/families/challenge')).toEqual({
      kind: 'api',
    });
    expect(route('https://theparentapp.hoboware.dev/families')).toEqual({
      kind: 'api',
    });
  });

  test('should send the sign-in service notice to the API', () => {
    expect(route('https://theparentapp.hoboware.dev/hobopass/account-deleted')).toEqual({
      kind: 'api',
    });
    expect(route('https://theparentapp.hoboware.dev/hobopass/session')).toEqual({ kind: 'api' });
  });

  test('should serve the app under /app/', () => {
    expect(route('https://theparentapp.hoboware.dev/app/')).toEqual({
      kind: 'app',
    });
    expect(route('https://theparentapp.hoboware.dev/app/allowed')).toEqual({
      kind: 'app',
    });
    expect(route('https://theparentapp.hoboware.dev/app/assets/index.js')).toEqual({ kind: 'app' });
  });

  test('should add the trailing slash to /app and keep the query', () => {
    expect(route('https://theparentapp.hoboware.dev/app?join=1')).toEqual({
      kind: 'redirect',
      location: '/app/?join=1',
    });
  });

  test('should retire the old root service worker', () => {
    expect(route('https://the-parent-app.hoboware.workers.dev/sw.js')).toEqual({
      kind: 'retire-worker',
    });
    expect(route('https://theparentapp.hoboware.dev/sw.js')).toEqual({
      kind: 'retire-worker',
    });
  });

  test('should move old app links on the workers.dev host under /app/', () => {
    expect(route('https://the-parent-app.hoboware.workers.dev/')).toEqual({
      kind: 'redirect',
      location: '/app/',
    });
    expect(route('https://the-parent-app.hoboware.workers.dev/pair?code=x')).toEqual({
      kind: 'redirect',
      location: '/app/pair?code=x',
    });
  });

  test('should proxy everything else on the custom host to the site', () => {
    expect(route('https://theparentapp.hoboware.dev/')).toEqual({
      kind: 'site',
      upstream: 'https://hobo-ware.github.io/the-parent-app/',
    });
    expect(route('https://theparentapp.hoboware.dev/style.css')).toEqual({
      kind: 'site',
      upstream: 'https://hobo-ware.github.io/the-parent-app/style.css',
    });
  });

  test('should not treat a path that only starts with the API or app prefix as either', () => {
    expect(route('https://theparentapp.hoboware.dev/familiesx').kind).toBe('site');
    expect(route('https://theparentapp.hoboware.dev/apple-touch-icon.png').kind).toBe('site');
  });
});
