/**
 * Sync Core HTTP app. A thin relay: it stores and serves signed whitelist
 * bundles and manages families + paired devices. It holds no business rules
 * those live in @the-parent-app/core on the client. Handlers extract, validate,
 * call the store, and respond. See .agents/rules/backend.md.
 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { generateDeviceToken, createDeviceGrant } from '@the-parent-app/core/pairing';
import { PushBundleRequestSchema } from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export interface AppConfig {
  readonly store: FamilyStore;
  readonly syncEndpoint: string;
  /**
   * Gates family creation on a public deployment - without it, anyone who finds
   * the URL can create rows against the account's quota. Left unset for local and
   * self-host runs, where the network is the boundary.
   */
  readonly signupSecret?: string;
}

function bearer(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

export function createApp({ store, syncEndpoint, signupSecret }: AppConfig): Hono {
  const app = new Hono();

  // Allow the browser parent app (a different origin) to call the API.
  app.use('*', cors());

  async function requireOwner(familyId: string, authHeader: string | undefined) {
    const family = await store.getFamily(familyId);
    if (!family) return { error: 'family not found', status: 404 as const };
    const token = bearer(authHeader);
    if (!token || token !== family.ownerToken) {
      return { error: 'owner authorization required', status: 401 as const };
    }
    return { family };
  }

  async function requireDevice(familyId: string, authHeader: string | undefined) {
    const family = await store.getFamily(familyId);
    if (!family) return { error: 'family not found', status: 404 as const };
    const token = bearer(authHeader);
    const device = token ? await store.findDevice(familyId, token) : null;
    if (!device || device.revoked) {
      return { error: 'valid device pairing required', status: 403 as const };
    }
    return { device };
  }

  // Create a family. Returns the owner token used to authorize curation.
  app.post('/families', async (c) => {
    if (signupSecret && bearer(c.req.header('Authorization')) !== signupSecret) {
      return c.json({ error: 'family creation is restricted' }, 401);
    }

    const family: Family = { id: crypto.randomUUID(), ownerToken: generateDeviceToken() };
    await store.createFamily(family);
    return c.json({ familyId: family.id, ownerToken: family.ownerToken }, 201);
  });

  // Confirm a family still exists (owner only), so a restored curator session can
  // tell a persisted identity from a stale one instead of pushing into the void.
  app.get('/families/:id', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    return c.json({ familyId });
  });

  // Pair a child device (owner only). Returns the payload a parent encodes as QR.
  app.post('/families/:id/devices', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const device: Device = { familyId, token: generateDeviceToken(), revoked: false };
    await store.addDevice(device);
    return c.json(
      createDeviceGrant({ familyId, deviceToken: device.token, syncEndpoint }),
      201,
    );
  });

  // Revoke a device (owner only).
  app.delete('/families/:id/devices/:token', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await store.revokeDevice(familyId, c.req.param('token'));
    return c.body(null, 204);
  });

  // Push the latest signed whitelist bundle (owner only).
  app.put('/families/:id/bundle', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = PushBundleRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid bundle payload' }, 400);

    await store.putBundle(familyId, parsed.data.signedBundle);
    return c.body(null, 204);
  });

  // Pull the latest signed bundle (paired device only).
  app.get('/families/:id/bundle', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const signedBundle = await store.getBundle(familyId);
    return c.json({ signedBundle });
  });

  return app;
}
