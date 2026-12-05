import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { type HobopassBinding, type HobopassSession } from './HobopassBinding';
import { createMemoryStore } from './memoryStore';

const SECRET = 'hook-secret';
const NOW_MS = 1_800_000_000_000;
const nowSeconds = Math.floor(NOW_MS / 1000);

const sessions: Record<string, HobopassSession> = {
  alice: { userId: 'alice', email: 'a@example.com', emailVerified: true },
  bob: { userId: 'bob', email: 'b@example.com', emailVerified: true },
  unverified: { userId: 'carol', email: 'c@example.com', emailVerified: false },
};

const hobopass: HobopassBinding = {
  async getSession(cookieHeader) {
    const name = cookieHeader?.match(/sid=(\w+)/)?.[1];
    return (name && sessions[name]) || null;
  },
};

const as = (user: string) => ({ Cookie: `sid=${user}` });
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const jsonBody = (body: unknown) => ({
  'content-type': 'application/json',
  body: JSON.stringify(body),
});

function setup(options: { hookSecret?: string | undefined } = { hookSecret: SECRET }) {
  const store = createMemoryStore();
  const app = createApp({
    store,
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    hobopass,
    hobopassHookSecret: options.hookSecret,
    now: () => NOW_MS,
  });
  const create = async (user?: string) => {
    const res = await app.request('/families', { method: 'POST', headers: user ? as(user) : {} });
    return { res, family: res.status === 201 ? ((await res.json()) as { familyId: string; ownerToken: string }) : null };
  };
  const claim = (familyId: string, ownerToken: string, user?: string) =>
    app.request(`/families/${familyId}/claim`, {
      method: 'POST',
      headers: { ...bearer(ownerToken), ...(user ? as(user) : {}) },
    });
  const putVault = (familyId: string, ownerToken: string, user: string, body: unknown) => {
    const { body: payload, ...contentType } = jsonBody(body);
    return app.request(`/families/${familyId}/vault`, {
      method: 'PUT',
      headers: { ...bearer(ownerToken), ...as(user), ...contentType },
      body: payload,
    });
  };
  const listVaults = (user?: string) =>
    app.request('/families/vaults', { headers: user ? as(user) : {} });
  return { app, store, create, claim, putVault, listVaults };
}

async function sign(body: string, secret = SECRET, t = nowSeconds) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `t=${t},v1=${hex}`;
}

describe('sync-core: hobopass session', () => {
  test('should report whether the request carries a verified hobopass session', async () => {
    const { app } = setup();
    const signedIn = async (cookie?: string) =>
      (await (await app.request('/hobopass/session', { headers: cookie ? { Cookie: cookie } : {} })).json()) as {
        signedIn: boolean;
      };
    expect(await signedIn()).toEqual({ signedIn: false });
    expect(await signedIn('sid=alice')).toEqual({ signedIn: true });
    expect(await signedIn('sid=unverified')).toEqual({ signedIn: false });
    expect(await signedIn('sid=nobody')).toEqual({ signedIn: false });
  });

  test('should answer signed out when the sign-in service is not bound', async () => {
    const app = createApp({ store: createMemoryStore(), syncEndpoint: 'https://s.example.com', signupProofBits: 0 });
    const res = await app.request('/hobopass/session', { headers: as('alice') });
    expect(await res.json()).toEqual({ signedIn: false });
  });
});

describe('sync-core: family owner', () => {
  test('should need a signed-in parent to create a family, who becomes its owner', async () => {
    const { store, create } = setup();
    expect((await create()).res.status).toBe(401);
    expect((await create('unverified')).res.status).toBe(401);

    const { res, family } = await create('alice');
    expect(res.status).toBe(201);
    expect((await store.getFamily(family?.familyId ?? ''))?.ownerUserId).toBe('alice');
  });

  test('should let a browser holding the owner token claim an unowned family', async () => {
    const { store, claim } = setup();
    await store.createFamily({ id: 'old', ownerToken: 'tok' });
    expect((await claim('old', 'tok')).status).toBe(401);
    expect((await claim('old', 'wrong', 'alice')).status).toBe(401);
    expect((await claim('missing', 'tok', 'alice')).status).toBe(404);
    expect((await store.getFamily('old'))?.ownerUserId ?? null).toBeNull();

    expect((await claim('old', 'tok', 'alice')).status).toBe(204);
    expect((await store.getFamily('old'))?.ownerUserId).toBe('alice');
  });

  test('should accept the claim again from the owner and refuse every other account', async () => {
    const { store, create, claim } = setup();
    const { family } = await create('alice');
    const { familyId, ownerToken } = family ?? { familyId: '', ownerToken: '' };

    expect((await claim(familyId, ownerToken, 'alice')).status).toBe(204);
    expect((await claim(familyId, ownerToken, 'bob')).status).toBe(409);
    expect((await store.getFamily(familyId))?.ownerUserId).toBe('alice');
  });
});

describe('sync-core: sealed vaults', () => {
  test('should store a vault for the owner and list it only to that user', async () => {
    const { create, putVault, listVaults } = setup();
    const { family } = await create('alice');
    const { familyId, ownerToken } = family ?? { familyId: '', ownerToken: '' };

    expect((await putVault(familyId, ownerToken, 'alice', { credentialId: 'cred', vault: 'v1.sealed' })).status).toBe(204);

    const mine = await listVaults('alice');
    expect(await mine.json()).toEqual({ vaults: [{ familyId, credentialId: 'cred', vault: 'v1.sealed' }] });
    expect(await (await listVaults('bob')).json()).toEqual({ vaults: [] });
    expect((await listVaults()).status).toBe(401);
  });

  test('should refuse a vault from anyone but the signed-in owner of the family', async () => {
    const { store, create, putVault } = setup();
    const { family } = await create('alice');
    const { familyId, ownerToken } = family ?? { familyId: '', ownerToken: '' };
    const body = { credentialId: 'cred', vault: 'v1.sealed' };

    expect((await putVault(familyId, ownerToken, 'bob', body)).status).toBe(403);
    expect((await putVault(familyId, 'wrong', 'alice', body)).status).toBe(401);
    expect((await putVault(familyId, ownerToken, 'nobody', body)).status).toBe(401);
    expect(await store.listVaultsForUser('alice')).toEqual([]);
    expect(await store.listVaultsForUser('bob')).toEqual([]);

    await store.createFamily({ id: 'unclaimed', ownerToken: 'tok' });
    expect((await putVault('unclaimed', 'tok', 'alice', body)).status).toBe(403);
  });

  test('should reject a malformed vault and cap the credentials per family', async () => {
    const { create, putVault } = setup();
    const { family } = await create('alice');
    const { familyId, ownerToken } = family ?? { familyId: '', ownerToken: '' };

    expect((await putVault(familyId, ownerToken, 'alice', { credentialId: 'c', vault: 'plain' })).status).toBe(400);
    expect((await putVault(familyId, ownerToken, 'alice', { vault: 'v1.x' })).status).toBe(400);

    for (let i = 0; i < 20; i++) {
      expect((await putVault(familyId, ownerToken, 'alice', { credentialId: `c${i}`, vault: 'v1.x' })).status).toBe(204);
    }
    expect((await putVault(familyId, ownerToken, 'alice', { credentialId: 'extra', vault: 'v1.x' })).status).toBe(409);
    expect((await putVault(familyId, ownerToken, 'alice', { credentialId: 'c0', vault: 'v1.y' })).status).toBe(204);
  });
});

describe('sync-core: pairing and child routes without a session', () => {
  test('should pair, sync, and request with no hobopass session at all', async () => {
    const { app, store } = setup();
    await store.createFamily({ id: 'f', ownerToken: 'tok', ownerUserId: 'alice' });

    const paired = await app.request('/families/f/devices', { method: 'POST', headers: bearer('tok') });
    expect(paired.status).toBe(201);
    const { deviceToken } = (await paired.json()) as { deviceToken: string };

    const pulled = await app.request('/families/f/bundle', { headers: bearer(deviceToken) });
    expect(pulled.status).toBe(200);
    const asked = await app.request('/families/f/requests', {
      method: 'POST',
      headers: { ...bearer(deviceToken), 'content-type': 'application/json' },
      body: JSON.stringify({ target: 'video', refId: 'abcdefghijk', title: 'A video' }),
    });
    expect(asked.status).toBe(201);
    expect((await app.request('/families/f/my-requests', { headers: bearer(deviceToken) })).status).toBe(200);
  });
});

describe('sync-core: hobopass account deleted notice', () => {
  const notice = (userId: string) => JSON.stringify({ type: 'account.deleted', userId });
  const post = (app: ReturnType<typeof setup>['app'], body: string, signature: string | null) =>
    app.request('/hobopass/account-deleted', {
      method: 'POST',
      headers: signature ? { 'hobopass-signature': signature } : {},
      body,
    });

  test('should delete every family of the user with its data and keep other users', async () => {
    const { app, store, create, putVault } = setup();
    const alice1 = (await create('alice')).family;
    const alice2 = (await create('alice')).family;
    const bob = (await create('bob')).family;
    await store.createFamily({ id: 'unowned', ownerToken: 'tok' });
    for (const family of [alice1, alice2, bob]) {
      const { familyId, ownerToken } = family ?? { familyId: '', ownerToken: '' };
      await putVault(familyId, ownerToken, familyId === bob?.familyId ? 'bob' : 'alice', {
        credentialId: 'cred',
        vault: 'v1.sealed',
      });
      await store.putBundle(familyId, {
        bundle: { version: 1, familyId, issuedAtMs: 0, entries: [] },
        signature: 'sig',
      });
      await store.addDevice({ familyId, token: 'dev', revoked: false });
    }

    const body = notice('alice');
    const res = await post(app, body, await sign(body));
    expect(res.status).toBe(200);

    for (const family of [alice1, alice2]) {
      const id = family?.familyId ?? '';
      expect(await store.getFamily(id)).toBeNull();
      expect(await store.getBundle(id)).toBeNull();
      expect(await store.findDevice(id, 'dev')).toBeNull();
    }
    expect(await store.listVaultsForUser('alice')).toEqual([]);
    expect(await store.getFamily(bob?.familyId ?? '')).not.toBeNull();
    expect(await store.getBundle(bob?.familyId ?? '')).not.toBeNull();
    expect(await store.listVaultsForUser('bob')).toHaveLength(1);
    expect(await store.getFamily('unowned')).not.toBeNull();
  });

  test('should answer 2xx for a user that owns nothing', async () => {
    const { app } = setup();
    const body = notice('stranger');
    expect((await post(app, body, await sign(body))).status).toBe(200);
  });

  test('should answer 503 while the secret is not set', async () => {
    const { app } = setup({ hookSecret: undefined });
    const body = notice('alice');
    expect((await post(app, body, await sign(body))).status).toBe(503);
  });

  test('should refuse a missing, forged, stale, or tampered signature and delete nothing', async () => {
    const { app, store, create } = setup();
    const { family } = await create('alice');
    const body = notice('alice');

    expect((await post(app, body, null)).status).toBe(401);
    expect((await post(app, body, await sign(body, 'other-secret'))).status).toBe(401);
    expect((await post(app, body, await sign(body, SECRET, nowSeconds - 3600))).status).toBe(401);
    expect((await post(app, notice('bob'), await sign(body))).status).toBe(401);
    expect((await post(app, body, 'garbage')).status).toBe(401);
    expect(await store.getFamily(family?.familyId ?? '')).not.toBeNull();
  });

  test('should reject a signed notice that is not an account deletion', async () => {
    const { app } = setup();
    for (const body of ['not json', '[]', JSON.stringify({ type: 'other', userId: 'alice' }), JSON.stringify({ type: 'account.deleted' })]) {
      expect((await post(app, body, await sign(body))).status).toBe(400);
    }
  });
});
