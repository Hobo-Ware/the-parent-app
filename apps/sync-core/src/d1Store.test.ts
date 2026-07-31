import { describe, expect, test } from 'bun:test';
import { Database } from 'bun:sqlite';
import { readFileSync } from 'node:fs';
import { type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';
import { createD1Store, type D1Database, type D1Value } from './d1Store';

const signed: SignedBundleMessage = {
  bundle: { version: 1, familyId: 'f', issuedAtMs: 0, entries: [] },
  signature: 'sig',
};

/**
 * D1 over local SQLite: the same statements the worker will issue, executed for
 * real, so the SQL is covered without deploying. Applying the checked-in
 * migration also proves it matches what the store expects.
 */
function fakeD1(): D1Database {
  const db = new Database(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));

  return {
    prepare(query: string) {
      const bound: D1Value[] = [];
      const statement: D1PreparedStatementLike = {
        bind(...values: readonly D1Value[]) {
          bound.push(...values);
          return statement;
        },
        first<T>() {
          return Promise.resolve((db.query(query).get(...bound) as T | null) ?? null);
        },
        run() {
          db.query(query).run(...bound);
          return Promise.resolve(undefined);
        },
      };
      return statement;
    },
  };
}

type D1PreparedStatementLike = ReturnType<D1Database['prepare']>;

describe('sync-core: d1 store', () => {
  test('families, devices, and bundles round-trip', async () => {
    const store = createD1Store(fakeD1());

    await store.createFamily({ id: 'f', ownerToken: 'owner' });
    expect((await store.getFamily('f'))?.ownerToken).toBe('owner');
    expect(await store.getFamily('missing')).toBeNull();

    await store.addDevice({ familyId: 'f', token: 't', revoked: false });
    expect((await store.findDevice('f', 't'))?.revoked).toBe(false);
    await store.revokeDevice('f', 't');
    expect((await store.findDevice('f', 't'))?.revoked).toBe(true);

    await store.putBundle('f', signed);
    expect((await store.getBundle('f'))?.bundle.familyId).toBe('f');
    expect(await store.getBundle('missing')).toBeNull();
  });

  test('re-pushing a bundle replaces it rather than failing on the primary key', async () => {
    const store = createD1Store(fakeD1());
    await store.createFamily({ id: 'f', ownerToken: 'owner' });

    await store.putBundle('f', signed);
    await store.putBundle('f', { ...signed, signature: 'newer' });
    expect((await store.getBundle('f'))?.signature).toBe('newer');
  });

  test('a corrupt stored bundle yields null rather than throwing (default-deny)', async () => {
    const db = fakeD1();
    const store = createD1Store(db);
    await store.createFamily({ id: 'f', ownerToken: 'owner' });
    await db
      .prepare('INSERT INTO bundles (family_id, signed) VALUES (?, ?)')
      .bind('f', '{"bundle":"not-a-bundle"}')
      .run();

    expect(await store.getBundle('f')).toBeNull();
  });
});
