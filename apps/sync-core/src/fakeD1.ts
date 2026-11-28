/** D1 over local SQLite built from the checked-in migrations, so tests also prove them. */
import { Database } from 'bun:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { type D1Database, type D1PreparedStatement, type D1Value } from './d1Store';

const MIGRATIONS = new URL('../migrations/', import.meta.url);

export function fakeD1(): D1Database {
  const db = new Database(':memory:');
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }

  return {
    prepare(query: string) {
      const bound: D1Value[] = [];
      const statement: D1PreparedStatement = {
        bind(...values: readonly D1Value[]) {
          bound.push(...values);
          return statement;
        },
        first<T>() {
          return Promise.resolve((db.query(query).get(...bound) as T | null) ?? null);
        },
        all<T>() {
          return Promise.resolve({ results: db.query(query).all(...bound) as T[] });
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
