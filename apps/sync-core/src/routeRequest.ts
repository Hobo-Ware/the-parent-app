export const APP_BASE = '/app';
export const SITE_ORIGIN = 'https://hobo-ware.github.io/the-parent-app';

export type RequestRoute =
  | { readonly kind: 'api' }
  | { readonly kind: 'app' }
  | { readonly kind: 'redirect'; readonly location: string }
  | { readonly kind: 'retire-worker' }
  | { readonly kind: 'site'; readonly upstream: string };

function isLegacyAppHost(hostname: string): boolean {
  return hostname.endsWith('.workers.dev') || hostname === 'localhost';
}

export function routeRequest(url: URL): RequestRoute {
  const path = url.pathname;
  if (path === '/families' || path.startsWith('/families/')) return { kind: 'api' };
  if (path.startsWith('/hobopass/')) return { kind: 'api' };
  if (path === APP_BASE) return { kind: 'redirect', location: `${APP_BASE}/${url.search}` };
  if (path.startsWith(`${APP_BASE}/`)) return { kind: 'app' };
  if (path === '/sw.js') return { kind: 'retire-worker' };
  if (isLegacyAppHost(url.hostname)) {
    return { kind: 'redirect', location: `${APP_BASE}${path}${url.search}` };
  }
  return { kind: 'site', upstream: `${SITE_ORIGIN}${path}${url.search}` };
}
