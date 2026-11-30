import { describe, expect, test } from 'bun:test';
import {
  buildBundle,
  generateSigningKeyPair,
  signBundle,
  verifyBundle,
} from '@the-parent-app/core/bundle';
import { fromEntries, isEntryAllowed } from '@the-parent-app/core/whitelist';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { solveSignupProof } from '@the-parent-app/core/signupProof';
import { createApp } from './app';
import { createMemoryStore } from './memoryStore';

const syncEndpoint = 'https://sync.example.com';
const channel: WhitelistEntry = {
  kind: 'youtube',
  target: 'channel',
  refId: 'abc',
  title: 'Approved',
  addedAtMs: 1,
  addedBy: 'parent',
};

function app() {
  return createApp({ store: createMemoryStore(), syncEndpoint, signupProofBits: 0 });
}

async function createFamily(a: ReturnType<typeof app>) {
  const res = await a.request('/families', { method: 'POST' });
  expect(res.status).toBe(201);
  return (await res.json()) as { familyId: string; ownerToken: string };
}

const ownerHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('sync-core: curate -> pull round-trip', () => {
  test('parent signs and pushes; paired device pulls and verifies', async () => {
    const a = app();
    const { familyId, ownerToken } = await createFamily(a);

    const pairRes = await a.request(`/families/${familyId}/devices`, {
      method: 'POST',
      headers: ownerHeaders(ownerToken),
    });
    expect(pairRes.status).toBe(201);
    const pairing = (await pairRes.json()) as { deviceToken: string; syncEndpoint: string };
    expect(pairing.syncEndpoint).toBe(syncEndpoint);

    const { privateKey, publicKey } = await generateSigningKeyPair();
    const bundle = buildBundle({
      familyId,
      issuedAtMs: 1000,
      whitelist: fromEntries([channel]),
    });
    const signed = await signBundle(bundle, privateKey);

    const pushRes = await a.request(`/families/${familyId}/bundle`, {
      method: 'PUT',
      headers: { ...ownerHeaders(ownerToken), 'content-type': 'application/json' },
      body: JSON.stringify({ signedBundle: signed }),
    });
    expect(pushRes.status).toBe(204);

    const pullRes = await a.request(`/families/${familyId}/bundle`, {
      headers: { Authorization: `Bearer ${pairing.deviceToken}` },
    });
    expect(pullRes.status).toBe(200);
    const { signedBundle } = (await pullRes.json()) as { signedBundle: typeof signed };

    const whitelist = await verifyBundle(signedBundle, publicKey);
    if (!whitelist) throw new Error('device failed to verify the pulled bundle');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
  });
});

describe('sync-core: access control', () => {
  test('an unpaired client cannot pull', async () => {
    const a = app();
    const { familyId } = await createFamily(a);

    expect((await a.request(`/families/${familyId}/bundle`)).status).toBe(403);
    expect(
      (
        await a.request(`/families/${familyId}/bundle`, {
          headers: { Authorization: 'Bearer not-a-real-token' },
        })
      ).status,
    ).toBe(403);
  });

  test('only the owner can push', async () => {
    const a = app();
    const { familyId } = await createFamily(a);
    const res = await a.request(`/families/${familyId}/bundle`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer wrong', 'content-type': 'application/json' },
      body: JSON.stringify({ signedBundle: null }),
    });
    expect(res.status).toBe(401);
  });

  test('a revoked device can no longer pull', async () => {
    const a = app();
    const { familyId, ownerToken } = await createFamily(a);
    const pairing = (await (
      await a.request(`/families/${familyId}/devices`, {
        method: 'POST',
        headers: ownerHeaders(ownerToken),
      })
    ).json()) as { deviceToken: string };

    const auth = { Authorization: `Bearer ${pairing.deviceToken}` };
    expect((await a.request(`/families/${familyId}/bundle`, { headers: auth })).status).toBe(200);

    const { devices } = (await (
      await a.request(`/families/${familyId}/devices`, { headers: ownerHeaders(ownerToken) })
    ).json()) as { devices: { id: string }[] };
    await a.request(`/families/${familyId}/devices/${devices.at(0)?.id}`, {
      method: 'DELETE',
      headers: ownerHeaders(ownerToken),
    });
    expect((await a.request(`/families/${familyId}/bundle`, { headers: auth })).status).toBe(403);
  });

  test('a missing family is a 404', async () => {
    const a = app();
    expect((await a.request('/families/nope/bundle')).status).toBe(404);
  });

  test('a signup secret gates family creation without touching the rest', async () => {
    const guarded = createApp({
      store: createMemoryStore(),
      syncEndpoint,
      signupSecret: 'shh',
      signupProofBits: 0,
    });

    expect((await guarded.request('/families', { method: 'POST' })).status).toBe(401);
    expect(
      (
        await guarded.request('/families', {
          method: 'POST',
          headers: ownerHeaders('wrong'),
        })
      ).status,
    ).toBe(401);

    const allowed = await guarded.request('/families', {
      method: 'POST',
      headers: ownerHeaders('shh'),
    });
    expect(allowed.status).toBe(201);
  });

  test('an owner can confirm its family exists; others cannot', async () => {
    const a = app();
    const { familyId, ownerToken } = await createFamily(a);

    const ok = await a.request(`/families/${familyId}`, { headers: ownerHeaders(ownerToken) });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ familyId });

    const wrongToken = await a.request(`/families/${familyId}`, {
      headers: ownerHeaders('not-the-owner'),
    });
    expect(wrongToken.status).toBe(401);

    expect((await a.request(`/families/${familyId}`)).status).toBe(401);
    expect((await a.request('/families/nope')).status).toBe(404);
  });
});

describe('sync-core: sign-up proof of work', () => {
  const guarded = (limitSignup?: (key: string) => Promise<boolean>) =>
    createApp({ store: createMemoryStore(), syncEndpoint, signupProofBits: 8, limitSignup });

  async function solvedBody(a: ReturnType<typeof guarded>) {
    const { challenge, bits } = (await (await a.request('/families/challenge')).json()) as {
      challenge: string;
      bits: number;
    };
    return { challenge, nonce: await solveSignupProof({ challenge, bits }) };
  }

  const post = (a: ReturnType<typeof guarded>, body: unknown, ip?: string) =>
    a.request('/families', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
      body: JSON.stringify(body),
    });

  test('should open a family only for a solved challenge, once', async () => {
    const a = guarded();
    expect((await a.request('/families', { method: 'POST' })).status).toBe(403);

    const body = await solvedBody(a);
    expect((await post(a, { ...body, nonce: body.nonce + 1 })).status).toBe(403);
    expect((await post(a, body)).status).toBe(201);
    expect((await post(a, body)).status).toBe(409);
  });

  test('should reject a challenge signed by another server', async () => {
    const body = await solvedBody(guarded());
    expect((await post(guarded(), body)).status).toBe(403);
  });

  test('should stop a client the limiter refuses', async () => {
    const a = guarded(async (ip) => ip !== '203.0.113.9');
    expect((await post(a, await solvedBody(a), '203.0.113.9')).status).toBe(429);
    expect((await post(a, await solvedBody(a), '198.51.100.1')).status).toBe(201);
  });
});
