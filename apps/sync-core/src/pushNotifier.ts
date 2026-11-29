import { type AccessRequest, type NewRequestPush } from '@the-parent-app/sync-protocol/messages';
import { type UpstreamFetch } from './lookupYouTube';
import { sendWebPush } from './sendWebPush';
import { type FamilyStore } from './store';
import { type VapidKeys } from './vapid';

const MAX_TITLE_CHARS = 120;
const GONE_STATUSES: ReadonlySet<number> = new Set([404, 410]);

export interface PushNotifier {
  notifyNewRequest(input: { familyId: string; request: AccessRequest }): Promise<void>;
}

export function createPushNotifier({
  store,
  vapid,
  fetch,
  now,
}: {
  store: FamilyStore;
  vapid: VapidKeys;
  fetch: UpstreamFetch;
  now: () => number;
}): PushNotifier {
  return {
    async notifyNewRequest({ familyId, request }) {
      const message: NewRequestPush = {
        kind: 'new-request',
        requestId: request.id,
        title: [...request.title].slice(0, MAX_TITLE_CHARS).join(''),
      };
      const payload = new TextEncoder().encode(JSON.stringify(message));

      for (const subscription of await store.listPushSubscriptions(familyId)) {
        const status = await sendWebPush({
          subscription,
          payload,
          vapid,
          fetch,
          nowMs: now(),
        }).catch(() => null);
        if (status !== null && GONE_STATUSES.has(status)) {
          await store.deletePushSubscription(familyId, subscription.endpoint);
        }
      }
    },
  };
}
