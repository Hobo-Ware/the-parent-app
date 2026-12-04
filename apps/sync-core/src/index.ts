/**
 * Self-host entry point. Runs the Sync Core on Bun with a local SQLite store.
 * The managed-cloud target uses the same createApp() with a Cloudflare-backed
 * store instead. See docs/self-hosting.md.
 */
import { createApp } from './app';
import { createSqliteStore } from './sqliteStore';
import { vapidFromEnv } from './vapid';

const port = Number(process.env.PORT ?? 8787);
// Bind all IPv4 interfaces by default so the Android emulator (10.0.2.2 -> host
// IPv4 loopback) can reach it, not just IPv6 localhost.
const hostname = process.env.HOST ?? '0.0.0.0';
const syncEndpoint = process.env.SYNC_ENDPOINT ?? `http://localhost:${port}`;
const dbPath = process.env.DB_PATH ?? 'the-parent-app.sqlite';

const parentOrigin = process.env.PARENT_ORIGIN;
const parentOrigins = parentOrigin ? ([parentOrigin] as const) : undefined;
const challengeKey = process.env.CHALLENGE_KEY;

const app = createApp({
  store: createSqliteStore(dbPath),
  syncEndpoint,
  parentOrigins,
  challengeKey,
  vapid: vapidFromEnv({
    VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
  }),
});

export default { port, hostname, fetch: app.fetch };
