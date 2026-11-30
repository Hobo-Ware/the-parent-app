import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { createMemoryStore } from './memoryStore';

async function setup() {
  let nowMs = Date.parse('2026-11-29T12:00:00Z');
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    now: () => nowMs,
  });
  const family = (await (await app.request('/families', { method: 'POST' })).json()) as {
    familyId: string;
    ownerToken: string;
  };
  const path = (rest: string) => `/families/${family.familyId}${rest}`;
  const owner = { Authorization: `Bearer ${family.ownerToken}` };
  const pair = async () => {
    const grant = (await (await app.request(path('/devices'), { method: 'POST', headers: owner })).json()) as {
      deviceToken: string;
    };
    return { Authorization: `Bearer ${grant.deviceToken}`, 'content-type': 'application/json' };
  };
  const sync = (device: Record<string, string>) => app.request(path('/bundle'), { headers: device });
  const list = async (headers: Record<string, string> = owner) => {
    const res = await app.request(path('/devices'), { headers });
    return { status: res.status, body: res.status === 200 ? ((await res.json()) as { devices: Record<string, unknown>[] }) : null };
  };
  const name = (device: Record<string, string>, body: unknown) =>
    app.request(path('/device-name'), { method: 'PUT', headers: device, body: JSON.stringify(body) });
  const disconnect = (id: unknown, headers: Record<string, string> = owner) =>
    app.request(path(`/devices/${id}`), { method: 'DELETE', headers });
  const advance = (days: number) => (nowMs += days * 86_400_000);
  return { pair, sync, list, name, disconnect, advance, owner };
}

describe('sync-core: device routes', () => {
  test('should list a phone only after it has synced, with its name and days', async () => {
    const { pair, sync, list, name, advance } = await setup();
    const phone = await pair();
    expect((await list()).body?.devices).toEqual([]);

    await sync(phone);
    expect((await name(phone, { name: '  Pixel 8a ' })).status).toBe(204);
    advance(1);
    await sync(phone);

    const devices = (await list()).body?.devices ?? [];
    expect(devices).toHaveLength(1);
    expect(devices.at(0)).toMatchObject({ name: 'Pixel 8a', pairedDay: '2026-11-29', lastSeenDay: '2026-11-30' });
    expect(JSON.stringify(devices)).not.toContain(phone.Authorization.slice(7));
  });

  test('should cut off a disconnected phone and drop it from the list', async () => {
    const { pair, sync, list, disconnect } = await setup();
    const kept = await pair();
    const removed = await pair();
    await sync(kept);
    await sync(removed);
    const before = (await list()).body?.devices ?? [];
    expect(before).toHaveLength(2);

    expect((await disconnect(before.at(1)?.id)).status).toBe(204);
    const statuses = [(await sync(kept)).status, (await sync(removed)).status].sort();
    expect(statuses).toEqual([200, 403]);
    expect((await list()).body?.devices).toHaveLength(1);
  });

  test('should keep the list and disconnect to the parent and naming to a phone', async () => {
    const { pair, sync, list, name, disconnect, owner } = await setup();
    const phone = await pair();
    await sync(phone);
    const id = (await list()).body?.devices.at(0)?.id;

    expect((await list(phone)).status).toBe(401);
    expect((await disconnect(id, phone)).status).toBe(401);
    expect((await name(owner, { name: 'x' })).status).toBe(403);
    expect((await name(phone, { name: '' })).status).toBe(400);
    expect((await name(phone, { name: 'x'.repeat(61) })).status).toBe(400);
  });
});
