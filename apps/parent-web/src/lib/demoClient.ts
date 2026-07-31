/**
 * The Sync Core client for the parent app. If VITE_SYNC_ENDPOINT is set, talk to
 * that real server (so a paired child device can pull what this parent pushes).
 * Otherwise fall back to demo mode: the real Sync Core app embedded in-browser
 * with an in-memory store, so the dashboard runs end-to-end with no backend.
 */
import { createSyncClient, type SyncClient } from '@the-parent-app/api-client';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';

export function createDemoClient(): SyncClient {
  const endpoint = import.meta.env.VITE_SYNC_ENDPOINT;
  if (endpoint) {
    return createSyncClient({
      baseUrl: endpoint,
      signupSecret: import.meta.env.VITE_SIGNUP_SECRET,
    });
  }
  const app = createApp({ store: createMemoryStore(), syncEndpoint: 'https://demo.local' });
  return createSyncClient({ baseUrl: '', fetch: async (input, init) => app.request(input, init) });
}
