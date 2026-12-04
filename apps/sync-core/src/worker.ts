/**
 * Managed-cloud entry point: the same createApp() the self-host target runs, bound
 * to D1 instead of local SQLite. See docs/self-hosting.md for the Bun entry.
 *
 * SYNC_ENDPOINT is the worker's own public URL. It travels in the pairing payload,
 * so a child device pulls from the deployed origin rather than from wherever the
 * parent's browser happens to be.
 */
import { type ExecutionContext } from 'hono';
import { createApp } from './app';
import { createCloudflareEmailSender, type EmailBinding } from './cloudflareEmailSender';
import { createD1Store, type D1Database } from './d1Store';
import { APP_BASE, routeRequest, SITE_ORIGIN } from './routeRequest';
import { vapidFromEnv } from './vapid';

interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  readonly DB: D1Database;
  readonly ASSETS: AssetFetcher;
  readonly SYNC_ENDPOINT: string;
  /** Public origin parents open the app on; SYNC_ENDPOINT's origin stays accepted for older passkeys. */
  readonly PARENT_ORIGIN?: string;
  /** Set as a secret (`wrangler secret put SIGNUP_SECRET`) to gate family creation. */
  readonly SIGNUP_SECRET?: string;
  /** Secret HMAC key for sign-up and passkey challenges; every isolate must share it. */
  readonly SIGNUP_PROOF_KEY?: string;
  /** Web Push keys (`bun run vapid:generate`); push stays off unless all three are set as secrets. */
  readonly VAPID_PUBLIC_KEY?: string;
  readonly VAPID_PRIVATE_KEY?: string;
  readonly VAPID_SUBJECT?: string;
  /** Cloudflare Email Service `send_email` binding; email stays off unless EMAIL_FROM is set too. */
  readonly EMAIL?: EmailBinding;
  /** Sender address on a domain onboarded to Email Service. */
  readonly EMAIL_FROM?: string;
  readonly SIGNUP_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
}

const RETIRE_ROOT_WORKER = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
    })(),
  );
});
`;

function parentOrigins(env: Env): readonly [string, ...string[]] {
  const syncOrigin = new URL(env.SYNC_ENDPOINT).origin;
  if (!env.PARENT_ORIGIN || env.PARENT_ORIGIN === syncOrigin) return [syncOrigin];
  return [env.PARENT_ORIGIN, syncOrigin];
}

async function appResponse(request: Request, assets: AssetFetcher): Promise<Response> {
  const response = await assets.fetch(request);
  if (response.status !== 404 || request.method !== 'GET') return response;
  if (!request.headers.get('accept')?.includes('text/html')) return response;
  return assets.fetch(new Request(new URL(`${APP_BASE}/`, request.url).href, request));
}

async function siteResponse(request: Request, upstream: string): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const response = await fetch(upstream, { method: request.method, redirect: 'manual' });
  const headers = new Headers(response.headers);
  const location = headers.get('location');
  if (location?.startsWith(SITE_ORIGIN)) {
    headers.set('location', location.slice(SITE_ORIGIN.length) || '/');
  }
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  return new Response(response.body, { status: response.status, headers });
}

let app: ReturnType<typeof createApp> | null = null;

function apiResponse(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Response | Promise<Response> {
  const limiter = env.SIGNUP_LIMITER;
  app ??= createApp({
    store: createD1Store(env.DB),
    syncEndpoint: env.SYNC_ENDPOINT,
    parentOrigins: parentOrigins(env),
    signupSecret: env.SIGNUP_SECRET,
    challengeKey: env.SIGNUP_PROOF_KEY,
    vapid: vapidFromEnv(env),
    limitSignup: limiter ? async (key) => (await limiter.limit({ key })).success : undefined,
    limitEmailCode: limiter ? async (key) => (await limiter.limit({ key })).success : undefined,
    emailSender:
      env.EMAIL && env.EMAIL_FROM
        ? createCloudflareEmailSender({ binding: env.EMAIL, from: env.EMAIL_FROM })
        : undefined,
  });
  return app.fetch(request, env, ctx);
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    const route = routeRequest(new URL(request.url));
    switch (route.kind) {
      case 'api':
        return apiResponse(request, env, ctx);
      case 'app':
        return appResponse(request, env.ASSETS);
      case 'redirect':
        return Response.redirect(new URL(route.location, request.url).toString(), 302);
      case 'retire-worker':
        return new Response(RETIRE_ROOT_WORKER, {
          headers: { 'content-type': 'text/javascript', 'cache-control': 'no-cache' },
        });
      case 'site':
        return siteResponse(request, route.upstream);
      default: {
        const unhandled: never = route;
        return unhandled;
      }
    }
  },
};
