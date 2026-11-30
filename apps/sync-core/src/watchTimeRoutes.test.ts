import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { createMemoryStore } from './memoryStore';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const A = 'UCaaaaaaaaaaaaaaaaaaaaaa';

async function setup() {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    now: () => NOW,
  });
  const family = (await (await app.request('/families', { method: 'POST' })).json()) as {
    familyId: string;
    ownerToken: string;
  };
  const owner = { Authorization: `Bearer ${family.ownerToken}` };
  const grant = (await (
    await app.request(`/families/${family.familyId}/devices`, { method: 'POST', headers: owner })
  ).json()) as { deviceToken: string };
  const device = { Authorization: `Bearer ${grant.deviceToken}`, 'content-type': 'application/json' };
  const upload = (entries: unknown, headers: Record<string, string> = device) =>
    app.request(`/families/${family.familyId}/watch-time`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ entries }),
    });
  const read = (headers: Record<string, string> = owner) =>
    app.request(`/families/${family.familyId}/watch-time`, { headers });
  return { upload, read, owner, device };
}

const entry = (day: string, seconds: number) => ({ day, channelId: A, channelTitle: 'SciShow Kids', seconds });

describe('sync-core: watch time routes', () => {
  test('should let a paired device add time and the parent read the 30-day totals', async () => {
    const { upload, read } = await setup();
    expect((await upload([entry('2026-11-30', 120), entry('2026-11-29', 60)])).status).toBe(204);
    const res = await read();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      days: 30,
      channels: [{ channelId: A, channelTitle: 'SciShow Kids', seconds: 180 }],
    });
  });

  test('should drop days outside the window instead of storing them', async () => {
    const { upload, read } = await setup();
    expect((await upload([entry('2026-10-31', 999), entry('2026-12-05', 999), entry('2026-11-01', 5)])).status).toBe(204);
    expect(((await (await read()).json()) as { channels: unknown[] }).channels).toEqual([
      { channelId: A, channelTitle: 'SciShow Kids', seconds: 5 },
    ]);
  });

  test('should refuse the parent token for uploads and a device token for reads', async () => {
    const { upload, read, owner, device } = await setup();
    expect((await upload([entry('2026-11-30', 1)], { ...owner, 'content-type': 'application/json' })).status).toBe(403);
    expect((await read(device)).status).toBe(401);
  });

  test('should refuse video ids, bad days and too many entries', async () => {
    const { upload } = await setup();
    expect((await upload([{ ...entry('2026-11-30', 1), channelId: 'dQw4w9WgXcQ' }])).status).toBe(400);
    expect((await upload([entry('30-11-2026', 1)])).status).toBe(400);
    expect((await upload(Array.from({ length: 41 }, () => entry('2026-11-30', 1)))).status).toBe(400);
    expect((await upload([])).status).toBe(400);
  });
});
