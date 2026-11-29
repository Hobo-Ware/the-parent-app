import { createSyncClient, type SyncClient } from '@the-parent-app/api-client';

export function createSyncClientForPage(): SyncClient {
  return createSyncClient({
    baseUrl: import.meta.env.VITE_SYNC_ENDPOINT || window.location.origin,
  });
}
