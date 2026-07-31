/**
 * Managed-cloud FamilyStore backed by Cloudflare D1. Same interface and the same
 * SQL shape as the self-host bun:sqlite adapter, so handlers are identical across
 * both targets (see .agents/rules/backend.md).
 *
 * D1 rather than KV because a parent pairs a device and the child pulls seconds
 * later; KV's eventual consistency would make that race visible as an unpaired
 * device. Only the fragment of the D1 surface actually used is typed here, which
 * keeps @cloudflare/workers-types out of a bun-typed workspace and lets the SQL
 * be tested against a real SQLite in-process.
 */
import {
  SignedBundleSchema,
  type SignedBundleMessage,
} from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export type D1Value = string | number | null;

export interface D1PreparedStatement {
  bind(...values: readonly D1Value[]): D1PreparedStatement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface FamilyRow {
  readonly id: string;
  readonly owner_token: string;
}

interface DeviceRow {
  readonly family_id: string;
  readonly token: string;
  readonly revoked: number;
}

interface BundleRow {
  readonly signed: string;
}

export function createD1Store(db: D1Database): FamilyStore {
  return {
    async createFamily(family: Family) {
      await db
        .prepare('INSERT INTO families (id, owner_token) VALUES (?, ?)')
        .bind(family.id, family.ownerToken)
        .run();
    },

    async getFamily(id: string) {
      const row = await db
        .prepare('SELECT id, owner_token FROM families WHERE id = ?')
        .bind(id)
        .first<FamilyRow>();
      return row ? { id: row.id, ownerToken: row.owner_token } : null;
    },

    async addDevice(device: Device) {
      await db
        .prepare('INSERT OR REPLACE INTO devices (family_id, token, revoked) VALUES (?, ?, ?)')
        .bind(device.familyId, device.token, device.revoked ? 1 : 0)
        .run();
    },

    async findDevice(familyId: string, token: string) {
      const row = await db
        .prepare('SELECT family_id, token, revoked FROM devices WHERE family_id = ? AND token = ?')
        .bind(familyId, token)
        .first<DeviceRow>();
      return row ? { familyId: row.family_id, token: row.token, revoked: row.revoked === 1 } : null;
    },

    async revokeDevice(familyId: string, token: string) {
      await db
        .prepare('UPDATE devices SET revoked = 1 WHERE family_id = ? AND token = ?')
        .bind(familyId, token)
        .run();
    },

    async putBundle(familyId: string, signed: SignedBundleMessage) {
      await db
        .prepare('INSERT OR REPLACE INTO bundles (family_id, signed) VALUES (?, ?)')
        .bind(familyId, JSON.stringify(signed))
        .run();
    },

    async getBundle(familyId: string) {
      const row = await db
        .prepare('SELECT signed FROM bundles WHERE family_id = ?')
        .bind(familyId)
        .first<BundleRow>();
      if (!row) return null;
      const parsed = SignedBundleSchema.safeParse(JSON.parse(row.signed));
      return parsed.success ? parsed.data : null;
    },
  };
}
