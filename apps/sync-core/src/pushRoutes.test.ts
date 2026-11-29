import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { generateBrowserPush, type FakeBrowserPush } from './fakeBrowserPush';
import { createMemoryStore } from './memoryStore';
import { generateVapidKeys } from './vapid';

const ENDPOINT = 'https://push.example.com/send/one';
const video = { target: 'video', refId: 'dQw4w9WgXcQ', title: 'Baby shark' };

interface Delivery {
  readonly url: string;
  readonly headers: Record<string, string>;
  readonly body: Uint8Array;
}

async function setup({
  withVapid = true,
  statusFor = () => 201,
  gate = Promise.resolve(),
}: {
  withVapid?: boolean;
  statusFor?: (url: string) => number;
  gate?: Promise<void>;
} = {}) {
  const store = createMemoryStore();
  const deliveries: Delivery[] = [];
  const vapid = withVapid
    ? { ...(await generateVapidKeys()), subject: 'mailto:parent@example.com' }
    : undefined;
  const app = createApp({
    store,
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    vapid,
    fetchPush: async (url, init) => {
      await gate;
      deliveries.push({
        url,
        headers: init?.headers as Record<string, string>,
        body: init?.body as Uint8Array,
      });
      return new Response(null, { status: statusFor(url) });
    },
  });

  const pending: Promise<unknown>[] = [];
  const executionCtx = {
    waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
    passThroughOnException: () => {},
  };
  const family = (await (await app.request('/families', { method: 'POST' })).json()) as {
    familyId: string;
    ownerToken: string;
  };
  const call = (path: string, token: string | null, init: RequestInit = {}) =>
    app.request(
      `/families/${family.familyId}${path}`,
      {
        ...init,
        headers: {
          'content-type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      undefined,
      executionCtx,
    );
  const owner = (path: string, init?: RequestInit) => call(path, family.ownerToken, init);
  const subscribe = (browser: FakeBrowserPush, endpoint = ENDPOINT) =>
    owner('/push/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ endpoint, keys: browser.keys }),
    });
  const pairChild = async () =>
    (
      (await (await owner('/devices', { method: 'POST' })).json()) as { deviceToken: string }
    ).deviceToken;
  const ask = async (body: Record<string, unknown> = video) =>
    call('/requests', await pairChild(), { method: 'POST', body: JSON.stringify(body) });
  const settle = () => Promise.all(pending.splice(0));

  return { store, vapid, deliveries, family, call, owner, subscribe, ask, settle };
}

describe('sync-core: push routes', () => {
  test('should report the public key when push is configured', async () => {
    const { owner, vapid } = await setup();
    const res = await owner('/push');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ available: true, publicKey: vapid?.publicKey });
  });

  test('should report push unavailable without keys, and refuse subscriptions', async () => {
    const { owner, subscribe } = await setup({ withVapid: false });
    expect(await (await owner('/push')).json()).toEqual({ available: false });
    expect((await subscribe(await generateBrowserPush())).status).toBe(503);
  });

  test('should require the owner for every push route', async () => {
    const { call } = await setup();
    const browser = await generateBrowserPush();
    const body = JSON.stringify({ endpoint: ENDPOINT, keys: browser.keys });

    expect((await call('/push', null)).status).toBe(401);
    expect((await call('/push', 'wrong')).status).toBe(401);
    expect((await call('/push/subscriptions', null, { method: 'POST', body })).status).toBe(401);
    expect(
      (await call('/push/subscriptions', null, { method: 'DELETE', body: '{}' })).status,
    ).toBe(401);
  });

  test('should not let a paired child device read or change push settings', async () => {
    const { call, owner } = await setup();
    const device = (
      (await (await owner('/devices', { method: 'POST' })).json()) as { deviceToken: string }
    ).deviceToken;
    const browser = await generateBrowserPush();
    expect((await call('/push', device)).status).toBe(401);
    expect(
      (
        await call('/push/subscriptions', device, {
          method: 'POST',
          body: JSON.stringify({ endpoint: ENDPOINT, keys: browser.keys }),
        })
      ).status,
    ).toBe(401);
  });

  test('should store a subscription once per endpoint and drop it on unsubscribe', async () => {
    const { store, family, subscribe, owner } = await setup();
    const browser = await generateBrowserPush();
    expect((await subscribe(browser)).status).toBe(204);
    expect((await subscribe(browser)).status).toBe(204);
    expect(await store.listPushSubscriptions(family.familyId)).toHaveLength(1);

    const res = await owner('/push/subscriptions', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint: ENDPOINT }),
    });
    expect(res.status).toBe(204);
    expect(await store.listPushSubscriptions(family.familyId)).toEqual([]);
  });

  test('should reject malformed subscriptions and non-https endpoints', async () => {
    const { subscribe, owner } = await setup();
    const browser = await generateBrowserPush();
    expect((await subscribe(browser, 'http://push.example.com/x')).status).toBe(400);
    expect((await subscribe(browser, 'http://127.0.0.1:9/x')).status).toBe(400);
    expect((await subscribe(browser, 'ftp://push.example.com/x')).status).toBe(400);
    expect(
      (
        await owner('/push/subscriptions', {
          method: 'POST',
          body: JSON.stringify({ endpoint: ENDPOINT, keys: { p256dh: 'short', auth: 'x' } }),
        })
      ).status,
    ).toBe(400);
    expect(
      (await owner('/push/subscriptions', { method: 'DELETE', body: '{}' })).status,
    ).toBe(400);
  });

  test('should cap how many notification devices one family can add', async () => {
    const { subscribe } = await setup();
    const browser = await generateBrowserPush();
    for (let n = 0; n < 10; n += 1) {
      expect((await subscribe(browser, `https://push.example.com/${n}`)).status).toBe(204);
    }
    expect((await subscribe(browser, 'https://push.example.com/11')).status).toBe(409);
    expect((await subscribe(browser, 'https://push.example.com/3')).status).toBe(204);
  });
});

describe('sync-core: push on a new request', () => {
  test('should send every subscribed browser an encrypted notice without child or device ids', async () => {
    const { subscribe, ask, settle, deliveries, vapid, family } = await setup();
    const first = await generateBrowserPush();
    const second = await generateBrowserPush();
    await subscribe(first, 'https://push.example.com/one');
    await subscribe(second, 'https://other-push.example.net/two');

    const res = await ask();
    expect(res.status).toBe(201);
    const { request } = (await res.json()) as { request: { id: string } };
    await settle();

    const byUrl = (url: string) => deliveries.find((d) => d.url === url);
    expect(deliveries).toHaveLength(2);
    const firstBody = JSON.parse(await first.decrypt(byUrl('https://push.example.com/one')?.body ?? new Uint8Array()));
    expect(firstBody).toEqual({ kind: 'new-request', requestId: request.id, title: 'Baby shark' });
    expect(
      await second.decrypt(byUrl('https://other-push.example.net/two')?.body ?? new Uint8Array()),
    ).toContain('Baby shark');

    const text = JSON.stringify(firstBody);
    expect(text).not.toContain(family.familyId);
    expect(text).not.toContain('deviceToken');

    const headers = byUrl('https://push.example.com/one')?.headers ?? {};
    expect(headers['Content-Encoding']).toBe('aes128gcm');
    expect(headers.Authorization).toStartWith('vapid t=');
    expect(headers.Authorization).toEndWith(`k=${vapid?.publicKey}`);
  });

  test('should not send anything for a repeated request or when nobody subscribed', async () => {
    const { subscribe, ask, settle, deliveries } = await setup();
    expect((await ask()).status).toBe(201);
    await settle();
    expect(deliveries).toEqual([]);

    await subscribe(await generateBrowserPush());
    expect((await ask()).status).toBe(200);
    await settle();
    expect(deliveries).toEqual([]);
  });

  test('should not send when push is not configured', async () => {
    const { ask, settle, deliveries } = await setup({ withVapid: false });
    expect((await ask()).status).toBe(201);
    await settle();
    expect(deliveries).toEqual([]);
  });

  test('should answer the child before the push finishes, by handing it to waitUntil', async () => {
    let release = () => {};
    const { subscribe, ask, settle, deliveries } = await setup({
      gate: new Promise<void>((resolve) => {
        release = resolve;
      }),
    });
    await subscribe(await generateBrowserPush());

    expect((await ask()).status).toBe(201);
    expect(deliveries).toEqual([]);
    release();
    await settle();
    expect(deliveries).toHaveLength(1);
  });

  test('should forget a subscription the push service reports gone, and keep the rest', async () => {
    const { subscribe, ask, settle, store, family, deliveries } = await setup({
      statusFor: (url) => (url.endsWith('/dead') ? 410 : 201),
    });
    const browser = await generateBrowserPush();
    await subscribe(browser, 'https://push.example.com/dead');
    await subscribe(browser, 'https://push.example.com/alive');
    await ask();
    await settle();

    expect(deliveries).toHaveLength(2);
    expect(
      (await store.listPushSubscriptions(family.familyId)).map((s) => s.endpoint),
    ).toEqual(['https://push.example.com/alive']);
  });

  test('should keep a subscription on a server error and still reach the others', async () => {
    const { subscribe, ask, settle, store, family, deliveries } = await setup({
      statusFor: (url) => (url.endsWith('/flaky') ? 503 : 201),
    });
    const browser = await generateBrowserPush();
    await subscribe(browser, 'https://push.example.com/flaky');
    await subscribe(browser, 'https://push.example.com/ok');
    await ask();
    await settle();

    expect(deliveries).toHaveLength(2);
    expect(await store.listPushSubscriptions(family.familyId)).toHaveLength(2);
  });

  test('should still create the request when the push service is unreachable', async () => {
    const store = createMemoryStore();
    const app = createApp({
      store,
      syncEndpoint: 'https://sync.example.com',
      signupProofBits: 0,
      vapid: { ...(await generateVapidKeys()), subject: 'mailto:parent@example.com' },
      fetchPush: () => Promise.reject(new Error('network down')),
    });
    const family = (await (await app.request('/families', { method: 'POST' })).json()) as {
      familyId: string;
      ownerToken: string;
    };
    const owner = { Authorization: `Bearer ${family.ownerToken}` };
    const browser = await generateBrowserPush();
    await app.request(`/families/${family.familyId}/push/subscriptions`, {
      method: 'POST',
      headers: { ...owner, 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: ENDPOINT, keys: browser.keys }),
    });
    const { deviceToken } = (await (
      await app.request(`/families/${family.familyId}/devices`, { method: 'POST', headers: owner })
    ).json()) as { deviceToken: string };

    const res = await app.request(`/families/${family.familyId}/requests`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${deviceToken}`, 'content-type': 'application/json' },
      body: JSON.stringify(video),
    });
    expect(res.status).toBe(201);
    await Bun.sleep(5);
    expect(await store.listPushSubscriptions(family.familyId)).toHaveLength(1);
  });

  test('should cut a very long title and keep the message in one record', async () => {
    const { subscribe, ask, settle, deliveries } = await setup();
    const browser = await generateBrowserPush();
    await subscribe(browser);
    await ask({ ...video, title: 'ä'.repeat(300) });
    await settle();
    const body = JSON.parse(await browser.decrypt(deliveries[0]?.body ?? new Uint8Array()));
    expect([...body.title]).toHaveLength(120);
  });
});
