import { type Hono } from 'hono';
import { DeviceNameSchema, type PairedDeviceList } from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export function registerDeviceRoutes({
  app,
  store,
  requireOwner,
  requireDevice,
}: {
  app: Hono;
  store: FamilyStore;
  requireOwner: (
    familyId: string,
    authHeader: string | undefined,
  ) => Promise<{ family: Family } | { error: string; status: 401 | 404 }>;
  requireDevice: (
    familyId: string,
    authHeader: string | undefined,
  ) => Promise<{ device: Device } | { error: string; status: 403 | 404 }>;
}): void {
  app.get('/families/:id/devices', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const response: PairedDeviceList = { devices: [...(await store.listDevices(familyId))] };
    return c.json(response);
  });

  app.delete('/families/:id/devices/:deviceId', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await store.revokeDeviceById(familyId, c.req.param('deviceId'));
    return c.body(null, 204);
  });

  app.put('/families/:id/device-name', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = DeviceNameSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid device name' }, 400);

    await store.nameDevice({ familyId, token: auth.device.token, name: parsed.data.name });
    return c.body(null, 204);
  });
}
