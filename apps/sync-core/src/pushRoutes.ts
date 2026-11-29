import { type Hono } from 'hono';
import {
  PushSubscriptionRequestSchema,
  PushUnsubscribeRequestSchema,
  type PushConfigResponse,
} from '@the-parent-app/sync-protocol/messages';
import { type Family, type FamilyStore } from './store';

const MAX_SUBSCRIPTIONS_PER_FAMILY = 10;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The server fetches this URL, so it must be a public https push service, never a LAN address. */
function isAcceptableEndpoint(endpoint: string, allowLoopbackHttp: boolean): boolean {
  const url = new URL(endpoint);
  if (url.protocol === 'https:') return true;
  return allowLoopbackHttp && url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
}

export function registerPushRoutes({
  app,
  store,
  publicKey,
  allowLoopbackHttp,
  now,
  requireOwner,
}: {
  app: Hono;
  store: FamilyStore;
  /** Undefined when this server has no VAPID keys, which turns push off. */
  publicKey: string | undefined;
  allowLoopbackHttp: boolean;
  now: () => number;
  requireOwner: (
    familyId: string,
    authHeader: string | undefined,
  ) => Promise<{ family: Family } | { error: string; status: 401 | 404 }>;
}): void {
  app.get('/families/:id/push', async (c) => {
    const auth = await requireOwner(c.req.param('id'), c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const config: PushConfigResponse = publicKey
      ? { available: true, publicKey }
      : { available: false };
    return c.json(config);
  });

  app.post('/families/:id/push/subscriptions', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);
    if (!publicKey) return c.json({ error: 'push notifications are not set up on this server' }, 503);

    const parsed = PushSubscriptionRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success || !isAcceptableEndpoint(parsed.data.endpoint, allowLoopbackHttp)) {
      return c.json({ error: 'invalid push subscription' }, 400);
    }
    const { endpoint, keys } = parsed.data;

    const existing = await store.listPushSubscriptions(familyId);
    const known = existing.some((subscription) => subscription.endpoint === endpoint);
    if (!known && existing.length >= MAX_SUBSCRIPTIONS_PER_FAMILY) {
      return c.json({ error: 'this family has too many notification devices' }, 409);
    }

    await store.addPushSubscription({
      familyId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      createdAtMs: now(),
    });
    return c.body(null, 204);
  });

  app.delete('/families/:id/push/subscriptions', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = PushUnsubscribeRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid push subscription' }, 400);

    await store.deletePushSubscription(familyId, parsed.data.endpoint);
    return c.body(null, 204);
  });
}
