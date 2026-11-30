import { type Hono } from 'hono';
import {
  WatchTimeUploadSchema,
  type WatchTimeResponse,
} from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export const WATCH_TIME_DAYS = 30;
const DAY_MS = 86_400_000;

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function registerWatchTimeRoutes({
  app,
  store,
  now,
  requireOwner,
  requireDevice,
}: {
  app: Hono;
  store: FamilyStore;
  now: () => number;
  requireOwner: (
    familyId: string,
    authHeader: string | undefined,
  ) => Promise<{ family: Family } | { error: string; status: 401 | 404 }>;
  requireDevice: (
    familyId: string,
    authHeader: string | undefined,
  ) => Promise<{ device: Device } | { error: string; status: 403 | 404 }>;
}): void {
  const firstKeptDay = () => utcDay(now() - (WATCH_TIME_DAYS - 1) * DAY_MS);

  app.post('/families/:id/watch-time', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = WatchTimeUploadSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid watch time' }, 400);

    const keepFromDay = firstKeptDay();
    const latestDay = utcDay(now() + DAY_MS);
    const entries = parsed.data.entries.filter((e) => e.day >= keepFromDay && e.day <= latestDay);
    await store.addWatchTime({ familyId, entries, keepFromDay });
    return c.body(null, 204);
  });

  app.get('/families/:id/watch-time', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const response: WatchTimeResponse = {
      days: WATCH_TIME_DAYS,
      channels: [...(await store.listWatchTime(familyId, firstKeptDay()))],
    };
    return c.json(response);
  });
}
