/**
 * Managed-cloud entry point: the same createApp() the self-host target runs, bound
 * to D1 instead of local SQLite. See docs/self-hosting.md for the Bun entry.
 *
 * SYNC_ENDPOINT is the worker's own public URL. It travels in the pairing payload,
 * so a child device pulls from the deployed origin rather than from wherever the
 * parent's browser happens to be.
 */
import { createApp } from './app';
import { createD1Store, type D1Database } from './d1Store';

export interface Env {
  readonly DB: D1Database;
  readonly SYNC_ENDPOINT: string;
  /** Set as a secret (`wrangler secret put SIGNUP_SECRET`) to gate family creation. */
  readonly SIGNUP_SECRET?: string;
}

let app: ReturnType<typeof createApp> | null = null;

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    app ??= createApp({
      store: createD1Store(env.DB),
      syncEndpoint: env.SYNC_ENDPOINT,
      signupSecret: env.SIGNUP_SECRET,
    });
    return app.fetch(request);
  },
};
