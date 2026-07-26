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
  test('createFamily parses the response', async () => {
    const { fetch } = stub(() =>
      Response.json({ familyId: 'f', ownerToken: 'o' }, { status: 201 }),
    );
    const client = createSyncClient({ baseUrl: 'https://sync.test', fetch });
    expect(await client.createFamily()).toEqual({ familyId: 'f', ownerToken: 'o' });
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
});
