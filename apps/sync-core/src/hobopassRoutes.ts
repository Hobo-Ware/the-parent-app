import { type Hono } from 'hono';
import { StoreVaultRequestSchema } from '@the-parent-app/sync-protocol/messages';
import { type HobopassBinding } from './HobopassBinding';
import { isValidHookSignature } from './hookSignature';
import { type RequireOwner } from './RequireOwner';
import { signedInUserId } from './signedInUserId';
import { type FamilyStore } from './store';

const MAX_VAULTS_PER_FAMILY = 20;

function deletedUserId(body: string): string | null {
  try {
    const { type, userId } = JSON.parse(body) as Record<string, unknown>;
    if (type !== 'account.deleted') return null;
    return typeof userId === 'string' && userId.length > 0 ? userId : null;
  } catch {
    return null;
  }
}

export function registerHobopassRoutes({
  app,
  store,
  hobopass,
  hookSecret,
  now,
  requireOwner,
}: {
  app: Hono;
  store: FamilyStore;
  hobopass: HobopassBinding | undefined;
  hookSecret: string | undefined;
  now: () => number;
  requireOwner: RequireOwner;
}): void {
  app.get('/hobopass/session', async (c) =>
    c.json({ signedIn: (await signedInUserId(hobopass, c.req.header('Cookie'))) !== null }),
  );

  app.get('/families/vaults', async (c) => {
    const userId = await signedInUserId(hobopass, c.req.header('Cookie'));
    if (!userId) return c.json({ error: 'sign in required' }, 401);

    const stored = await store.listVaultsForUser(userId);
    return c.json({
      vaults: stored.map(({ familyId, credentialId, vault }) => ({ familyId, credentialId, vault })),
    });
  });

  app.post('/families/:id/claim', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);
    const userId = await signedInUserId(hobopass, c.req.header('Cookie'));
    if (!userId) return c.json({ error: 'sign in required' }, 401);

    if (!auth.family.ownerUserId) await store.claimFamily(familyId, userId);
    const claimed = await store.getFamily(familyId);
    if (claimed?.ownerUserId !== userId) {
      return c.json({ error: 'this family belongs to another account' }, 409);
    }
    return c.body(null, 204);
  });

  app.put('/families/:id/vault', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);
    const userId = await signedInUserId(hobopass, c.req.header('Cookie'));
    if (!userId) return c.json({ error: 'sign in required' }, 401);
    if (auth.family.ownerUserId !== userId) {
      return c.json({ error: 'claim this family with your account first' }, 403);
    }

    const parsed = StoreVaultRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid vault payload' }, 400);

    const mine = (await store.listVaultsForUser(userId)).filter((v) => v.familyId === familyId);
    const known = mine.some((v) => v.credentialId === parsed.data.credentialId);
    if (!known && mine.length >= MAX_VAULTS_PER_FAMILY) {
      return c.json({ error: 'this family has too many saved passkeys' }, 409);
    }
    await store.putVault({ familyId, ...parsed.data, createdAtMs: now() });
    return c.body(null, 204);
  });

  app.post('/hobopass/account-deleted', async (c) => {
    if (!hookSecret) return c.json({ error: 'not_configured' }, 503);
    const body = await c.req.text();
    const valid = await isValidHookSignature({
      secret: hookSecret,
      header: c.req.header('hobopass-signature') ?? null,
      body,
      nowSeconds: Math.floor(now() / 1000),
    });
    if (!valid) return c.json({ error: 'unauthorized' }, 401);

    const userId = deletedUserId(body);
    if (!userId) return c.json({ error: 'invalid' }, 400);
    await store.deleteFamiliesOwnedBy(userId);
    return c.json({ deleted: true });
  });
}
