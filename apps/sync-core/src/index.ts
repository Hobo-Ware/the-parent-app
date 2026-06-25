/**
 * Self-host entry point. Runs the Sync Core on Bun with a local SQLite store.
 * The managed-cloud target uses the same createApp() with a Cloudflare-backed
 * store instead. See docs/self-hosting.md.
 */
import { createApp } from './app';
import { createSqliteStore } from './sqliteStore';

const port = Number(process.env.PORT ?? 8787);
const syncEndpoint = process.env.SYNC_ENDPOINT ?? `http://localhost:${port}`;
const dbPath = process.env.DB_PATH ?? 'the-parent-app.sqlite';

const app = createApp({ store: createSqliteStore(dbPath), syncEndpoint });

export default { port, fetch: app.fetch };
