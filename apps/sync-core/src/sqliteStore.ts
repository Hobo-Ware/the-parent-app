/**
 * Self-host FamilyStore backed by Bun's built-in SQLite. Same interface as the
 * in-memory and (future) Cloudflare adapters, so handlers are unchanged. The
 * managed-cloud target swaps this for D1 + a per-family Durable Object.
 */
import { Database } from 'bun:sqlite';
import {
  SignedBundleSchema,
  type SignedBundleMessage,
} from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export function createSqliteStore(path: string): FamilyStore {
  const db = new Database(path);
  db.exec('PRAGMA journal_mode = WAL;');
  db.run('CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, owner_token TEXT NOT NULL)');
  db.run(
    'CREATE TABLE IF NOT EXISTS devices (family_id TEXT, token TEXT, revoked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (family_id, token))',
  );
  db.run('CREATE TABLE IF NOT EXISTS bundles (family_id TEXT PRIMARY KEY, signed TEXT NOT NULL)');

  return {
    async createFamily(family: Family) {
      db.run('INSERT INTO families (id, owner_token) VALUES (?, ?)', [family.id, family.ownerToken]);
    },
    async getFamily(id: string) {
      const row = db
        .query<{ id: string; owner_token: string }, [string]>(
          'SELECT id, owner_token FROM families WHERE id = ?',
        )
        .get(id);
      return row ? { id: row.id, ownerToken: row.owner_token } : null;
    },
    async addDevice(device: Device) {
      db.run('INSERT OR REPLACE INTO devices (family_id, token, revoked) VALUES (?, ?, ?)', [
        device.familyId,
        device.token,
        device.revoked ? 1 : 0,
      ]);
    },
    async findDevice(familyId: string, token: string) {
      const row = db
        .query<{ family_id: string; token: string; revoked: number }, [string, string]>(
          'SELECT family_id, token, revoked FROM devices WHERE family_id = ? AND token = ?',
        )
        .get(familyId, token);
      return row
        ? { familyId: row.family_id, token: row.token, revoked: row.revoked === 1 }
        : null;
    },
    async revokeDevice(familyId: string, token: string) {
      db.run('UPDATE devices SET revoked = 1 WHERE family_id = ? AND token = ?', [familyId, token]);
    },
    async putBundle(familyId: string, signed: SignedBundleMessage) {
      db.run('INSERT OR REPLACE INTO bundles (family_id, signed) VALUES (?, ?)', [
        familyId,
        JSON.stringify(signed),
      ]);
    },
    async getBundle(familyId: string) {
      const row = db
        .query<{ signed: string }, [string]>('SELECT signed FROM bundles WHERE family_id = ?')
        .get(familyId);
      if (!row) return null;
      const parsed = SignedBundleSchema.safeParse(JSON.parse(row.signed));
      return parsed.success ? parsed.data : null;
    },
  };
}
