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
import { createD1Store, type D1Database } from './d1Store';
import { vapidFromEnv } from './vapid';

export interface Env {
  readonly DB: D1Database;
  readonly SYNC_ENDPOINT: string;
  /** Set as a secret (`wrangler secret put SIGNUP_SECRET`) to gate family creation. */
  readonly SIGNUP_SECRET?: string;
  /** Secret HMAC key for sign-up and passkey challenges; every isolate must share it. */
  readonly SIGNUP_PROOF_KEY?: string;
  /** Web Push keys (`bun run vapid:generate`); push stays off unless all three are set as secrets. */
  readonly VAPID_PUBLIC_KEY?: string;
  readonly VAPID_PRIVATE_KEY?: string;
  readonly VAPID_SUBJECT?: string;
  readonly SIGNUP_LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
}

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    const limiter = env.SIGNUP_LIMITER;
    app ??= createApp({
      store: createD1Store(env.DB),
      syncEndpoint: env.SYNC_ENDPOINT,
      signupSecret: env.SIGNUP_SECRET,
      challengeKey: env.SIGNUP_PROOF_KEY,
      vapid: vapidFromEnv(env),
      limitSignup: limiter ? async (key) => (await limiter.limit({ key })).success : undefined,
    });
    return app.fetch(request, env, ctx);
  },
};
