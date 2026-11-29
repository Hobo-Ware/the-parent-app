import { describe, expect, test } from 'bun:test';
import { createSyncClient, type FetchLike } from './createSyncClient';

interface Captured {
  url: string;
  init: RequestInit | undefined;
}

function stub(handler: (url: string, init?: RequestInit) => Response) {
  const calls: Captured[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return handler(url, init);
  };
  return { fetch, calls };
}

describe('api-client: createSyncClient', () => {
  test('createFamily solves the challenge and sends the proof', async () => {
    const { fetch, calls } = stub((url) =>
      url.endsWith('/challenge')
        ? Response.json({ challenge: 'c', bits: 0, inviteRequired: false })
        : Response.json({ familyId: 'f', ownerToken: 'o' }, { status: 201 }),
    );
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(await client.createFamily()).toEqual({ familyId: 'f', ownerToken: 'o' });
    expect(calls.at(1)?.url).toBe('https://sync.test/families');
    expect(JSON.parse(calls.at(1)?.init?.body as string)).toEqual({ challenge: 'c', nonce: 0 });
  });

  test('pushBundle sends PUT with auth + signed bundle body', async () => {
    const { fetch, calls } = stub(() => new Response(null, { status: 204 }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    const signedBundle = {
      bundle: { version: 1 as const, familyId: 'f', issuedAtMs: 0, entries: [] },
      signature: 'sig',
    };
    await client.pushBundle({ familyId: 'f', ownerToken: 'o', signedBundle });

    const call = calls.at(0);
    expect(call?.url).toBe('https://sync.test/families/f/bundle');
    expect(call?.init?.method).toBe('PUT');
    expect((call?.init?.headers as Record<string, string>).Authorization).toBe('Bearer o');
    expect(JSON.parse(call?.init?.body as string)).toEqual({ signedBundle });
  });

  test('pullBundle returns null when empty', async () => {
    const { fetch } = stub(() => Response.json({ signedBundle: null }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(await client.pullBundle({ familyId: 'f', deviceToken: 'd' })).toBeNull();
  });

  test('familyExists reports a live family, and a gone one without throwing', async () => {
    const live = createSyncClient({
      baseUrl: 'https://sync.test',
      fetch: stub(() => Response.json({ familyId: 'f' })).fetch,
    });
    expect(await live.familyExists({ familyId: 'f', ownerToken: 'o' })).toBe(true);

    for (const status of [401, 404]) {
      const gone = createSyncClient({
        baseUrl: 'https://sync.test',
        fetch: stub(() => new Response(null, { status })).fetch,
      });
      expect(await gone.familyExists({ familyId: 'f', ownerToken: 'o' })).toBe(false);
    }
  });

  test('familyExists throws on an outage, so it is never read as a lost family', async () => {
    const { fetch } = stub(() => new Response(null, { status: 503 }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(client.familyExists({ familyId: 'f', ownerToken: 'o' })).rejects.toThrow('503');
  });

  test('a non-OK response throws', async () => {
    const { fetch } = stub(() => new Response('nope', { status: 403 }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(client.pullBundle({ familyId: 'f', deviceToken: 'd' })).rejects.toThrow('403');
  });

  test('lookup encodes the url, parses a hit, and maps 422 to null', async () => {
    const hit = { target: 'video', refId: 'dQw4w9WgXcQ', title: 'A video' };
    const { fetch, calls } = stub((url) =>
      url.includes('nothing') ? new Response(null, { status: 422 }) : Response.json(hit),
    );
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });

    expect(await client.lookup({ familyId: 'f', ownerToken: 'o', url: 'https://youtu.be/x?a=1&b=2' })).toEqual(hit);
    expect(calls.at(0)?.url).toBe(
      'https://sync.test/families/f/lookup?url=https%3A%2F%2Fyoutu.be%2Fx%3Fa%3D1%26b%3D2',
    );
    expect(await client.lookup({ familyId: 'f', ownerToken: 'o', url: 'nothing' })).toBeNull();
  });

  test('listRequests rejects a response that breaks the contract', async () => {
    const { fetch } = stub(() => Response.json({ requests: [{ id: 'x' }] }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(client.listRequests({ familyId: 'f', ownerToken: 'o' })).rejects.toThrow();
  });

  test('pushConfig parses an available and an unavailable server', async () => {
    const on = createSyncClient({
      baseUrl: 'https://sync.test',
      fetch: stub(() => Response.json({ available: true, publicKey: 'k' })).fetch,
    });
    expect(await on.pushConfig({ familyId: 'f', ownerToken: 'o' })).toEqual({
      available: true,
      publicKey: 'k',
    });

    const { fetch, calls } = stub(() => Response.json({ available: false }));
    const off = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(await off.pushConfig({ familyId: 'f', ownerToken: 'o' })).toEqual({ available: false });
    expect(calls.at(0)?.url).toBe('https://sync.test/families/f/push');
    expect((calls.at(0)?.init?.headers as Record<string, string>).Authorization).toBe('Bearer o');
  });

  test('subscribePush and unsubscribePush send the subscription and the endpoint with owner auth', async () => {
    const { fetch, calls } = stub(() => new Response(null, { status: 204 }));
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    const subscription = {
      endpoint: 'https://push.example.com/x',
      keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
    };

    await client.subscribePush({ familyId: 'f', ownerToken: 'o', subscription });
    await client.unsubscribePush({ familyId: 'f', ownerToken: 'o', endpoint: subscription.endpoint });

    expect(calls.map((c) => [c.init?.method, c.url])).toEqual([
      ['POST', 'https://sync.test/families/f/push/subscriptions'],
      ['DELETE', 'https://sync.test/families/f/push/subscriptions'],
    ]);
    expect(JSON.parse(calls.at(0)?.init?.body as string)).toEqual(subscription);
    expect(JSON.parse(calls.at(1)?.init?.body as string)).toEqual({ endpoint: subscription.endpoint });
  });
});
