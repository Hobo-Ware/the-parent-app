/**
 * Demo mode: embed the real Sync Core app in-browser with an in-memory store,
 * so the dashboard runs end-to-end with no backend to start. The injected
 * fetch routes the typed client straight into the Hono app. A real deployment
 * swaps this for `createSyncClient({ baseUrl: 'https://…' })`.
 */
import { createSyncClient, type SyncClient } from '@the-parent-app/api-client';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';

export function createDemoClient(): SyncClient {
  const app = createApp({ store: createMemoryStore(), syncEndpoint: 'https://demo.local' });
  return createSyncClient({ baseUrl: '', fetch: async (input, init) => app.request(input, init) });
}
