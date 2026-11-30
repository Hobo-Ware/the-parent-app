import { describe, expect, test } from 'bun:test';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { createApp } from './app';
import { createMemoryStore } from './memoryStore';

const DAY_MS = 24 * 60 * 60 * 1000;

async function setup() {
  let clock = 1_000_000;
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    now: () => clock,
  });
  const family = (await (await app.request('/families', { method: 'POST' })).json()) as {
    familyId: string;
    ownerToken: string;
  };
  const pair = async () =>
    (
      (await (
        await app.request(`/families/${family.familyId}/devices`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${family.ownerToken}` },
        })
      ).json()) as { deviceToken: string }
    ).deviceToken;

  const call = (path: string, token: string | null, init: RequestInit = {}) =>
    app.request(`/families/${family.familyId}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  const ask = (token: string, body: Record<string, unknown>) =>
    call('/requests', token, { method: 'POST', body: JSON.stringify(body) });

  return {
    app,
    ...family,
    pair,
    call,
    ask,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

const video = { target: 'video', refId: 'dQw4w9WgXcQ', title: 'A video' };
const json = async <T>(res: Response) => (await res.json()) as T;

describe('sync-core: access request routes', () => {
  test('should create a request for a paired device and return it with 201', async () => {
    const { pair, ask } = await setup();
    const device = await pair();

    const res = await ask(device, {
      ...video,
      channelTitle: 'Channel',
      thumbnailUrl: 'https://evil.example/x.jpg',
    });
    expect(res.status).toBe(201);
    const { request } = await json<{ request: AccessRequest & Record<string, unknown> }>(res);
    expect(request).toMatchObject({ ...video, channelTitle: 'Channel', status: 'pending' });
    expect(request.createdAtMs).toBe(1_000_000);
    expect(request.thumbnailUrl).toBeUndefined();
    expect(request.deviceToken).toBeUndefined();
    expect(request.familyId).toBeUndefined();
  });

  test('should reject requests without a valid device token', async () => {
    const { ask, call, ownerToken, pair } = await setup();
    expect((await call('/requests', null, { method: 'POST', body: JSON.stringify(video) })).status).toBe(403);
    expect((await ask('not-a-device', video)).status).toBe(403);
    expect((await ask(ownerToken, video)).status).toBe(403);

    const device = await pair();
    await call('/my-requests', device);
    const { devices } = (await (await call('/devices', ownerToken)).json()) as { devices: { id: string }[] };
    await call(`/devices/${devices.at(0)?.id}`, ownerToken, { method: 'DELETE' });
    expect((await ask(device, video)).status).toBe(403);
    expect((await call('/my-requests', device)).status).toBe(403);
  });

  test('should reject an invalid body with 400', async () => {
    const { pair, ask, call } = await setup();
    const device = await pair();
    expect((await ask(device, { ...video, refId: 'bad id!' })).status).toBe(400);
    expect((await ask(device, { ...video, target: 'short' })).status).toBe(400);
    expect((await ask(device, { ...video, title: 'x'.repeat(301) })).status).toBe(400);
    expect((await call('/requests', device, { method: 'POST', body: 'not json' })).status).toBe(400);
  });

  test('should be idempotent per family on target and ref, keeping a denial', async () => {
    const { pair, ask, call, ownerToken } = await setup();
    const device = await pair();
    const first = await json<{ request: AccessRequest }>(await ask(device, video));

    await call(`/requests/${first.request.id}`, ownerToken, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'denied' }),
    });

    const again = await ask(await pair(), { ...video, title: 'Renamed' });
    expect(again.status).toBe(200);
    const { request } = await json<{ request: AccessRequest }>(again);
    expect(request.id).toBe(first.request.id);
    expect(request.status).toBe('denied');
    expect(request.title).toBe('A video');
  });

  test('should answer 429 once the family has 50 pending requests', async () => {
    const { pair, ask } = await setup();
    const device = await pair();
    for (let i = 0; i < 50; i++) {
      expect((await ask(device, { ...video, refId: `v${i}` })).status).toBe(201);
    }
    expect((await ask(device, { ...video, refId: 'one-more' })).status).toBe(429);
    expect((await ask(device, { ...video, refId: 'v7' })).status).toBe(200);
  });

  test('should scope my-requests to the asking device, newest first', async () => {
    const { pair, ask, call, advance } = await setup();
    const alice = await pair();
    const bob = await pair();
    await ask(alice, { ...video, refId: 'a1' });
    advance(1);
    await ask(bob, { ...video, refId: 'b1' });
    advance(1);
    await ask(alice, { ...video, refId: 'a2' });

    const mine = await json<{ requests: AccessRequest[] }>(await call('/my-requests', alice));
    expect(mine.requests.map((r) => r.refId)).toEqual(['a2', 'a1']);
  });

  test('should let only the owner list, decide, and delete', async () => {
    const { pair, ask, call, ownerToken, advance } = await setup();
    const device = await pair();
    const older = await json<{ request: AccessRequest }>(await ask(device, { ...video, refId: 'old' }));
    advance(10);
    await ask(device, { ...video, refId: 'new' });

    expect((await call('/requests', device)).status).toBe(401);
    expect((await call('/requests', null)).status).toBe(401);
    expect(
      (
        await call(`/requests/${older.request.id}`, device, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'approved' }),
        })
      ).status,
    ).toBe(401);
    expect((await call(`/requests/${older.request.id}`, device, { method: 'DELETE' })).status).toBe(401);

    advance(5);
    const decided = await call(`/requests/${older.request.id}`, ownerToken, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'approved' }),
    });
    expect(decided.status).toBe(200);
    expect((await json<{ request: AccessRequest }>(decided)).request).toMatchObject({
      status: 'approved',
      decidedAtMs: 1_000_015,
    });

    const list = await json<{ requests: AccessRequest[] }>(await call('/requests', ownerToken));
    expect(list.requests.map((r) => [r.refId, r.status])).toEqual([
      ['new', 'pending'],
      ['old', 'approved'],
    ]);

    expect((await call(`/requests/${older.request.id}`, ownerToken, { method: 'DELETE' })).status).toBe(204);
    const after = await json<{ requests: AccessRequest[] }>(await call('/requests', ownerToken));
    expect(after.requests.map((r) => r.refId)).toEqual(['new']);
  });

  test('should 404 a decision on a missing request and 400 a bad status', async () => {
    const { call, ownerToken, pair, ask } = await setup();
    const missing = await call('/requests/nope', ownerToken, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'approved' }),
    });
    expect(missing.status).toBe(404);

    const { request } = await json<{ request: AccessRequest }>(await ask(await pair(), video));
    const bad = await call(`/requests/${request.id}`, ownerToken, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'pending' }),
    });
    expect(bad.status).toBe(400);
  });

  test('should delete requests older than 30 days on the next list call', async () => {
    const { pair, ask, call, ownerToken, advance } = await setup();
    const device = await pair();
    await ask(device, { ...video, refId: 'stale' });
    advance(29 * DAY_MS);
    await ask(device, { ...video, refId: 'fresh' });

    advance(DAY_MS + 1);
    const owner = await json<{ requests: AccessRequest[] }>(await call('/requests', ownerToken));
    expect(owner.requests.map((r) => r.refId)).toEqual(['fresh']);
    const mine = await json<{ requests: AccessRequest[] }>(await call('/my-requests', device));
    expect(mine.requests.map((r) => r.refId)).toEqual(['fresh']);

    expect((await ask(device, { ...video, refId: 'stale' })).status).toBe(201);
  });

  test('should let a browser preflight PATCH and DELETE', async () => {
    const { app, familyId } = await setup();
    for (const method of ['PATCH', 'DELETE']) {
      const res = await app.request(`/families/${familyId}/requests/x`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://parent.example',
          'Access-Control-Request-Method': method,
          'Access-Control-Request-Headers': 'authorization, content-type',
        },
      });
      expect(res.status).toBe(204);
      expect(res.headers.get('Access-Control-Allow-Methods')).toContain(method);
    }
  });

  test('should serve the signed bundle to the owner only on the owner route', async () => {
    const { call, ownerToken, pair } = await setup();
    expect((await call('/bundle/owner', ownerToken)).status).toBe(200);
    expect(await json(await call('/bundle/owner', ownerToken))).toEqual({ signedBundle: null });
    expect((await call('/bundle/owner', await pair())).status).toBe(401);
  });
});
