import { type PairedDevice } from '@the-parent-app/sync-protocol/messages';

export interface DeviceRow {
  readonly family_id: string;
  readonly token: string;
  readonly revoked: number;
  readonly last_seen_day: string | null;
}

export interface PairedDeviceRow {
  readonly id: string;
  readonly name: string | null;
  readonly first_seen_day: string;
  readonly last_seen_day: string;
}

export const DEVICE_SQL = {
  createDetails: `CREATE TABLE IF NOT EXISTS device_details (family_id TEXT NOT NULL, token TEXT NOT NULL, id TEXT NOT NULL, name TEXT, first_seen_day TEXT NOT NULL, last_seen_day TEXT NOT NULL, PRIMARY KEY (family_id, token), UNIQUE (family_id, id))`,
  insert: 'INSERT OR REPLACE INTO devices (family_id, token, revoked) VALUES (?, ?, ?)',
  find: `SELECT d.family_id, d.token, d.revoked, x.last_seen_day FROM devices d LEFT JOIN device_details x ON x.family_id = d.family_id AND x.token = d.token WHERE d.family_id = ? AND d.token = ?`,
  seen: `INSERT INTO device_details (family_id, token, id, first_seen_day, last_seen_day) VALUES (?, ?, ?, ?, ?) ON CONFLICT (family_id, token) DO UPDATE SET last_seen_day = excluded.last_seen_day`,
  name: 'UPDATE device_details SET name = ? WHERE family_id = ? AND token = ?',
  list: `SELECT x.id, x.name, x.first_seen_day, x.last_seen_day FROM device_details x JOIN devices d ON d.family_id = x.family_id AND d.token = x.token WHERE x.family_id = ? AND d.revoked = 0 ORDER BY x.first_seen_day, x.id`,
  revokeById: `UPDATE devices SET revoked = 1 WHERE family_id = ? AND token = (SELECT token FROM device_details WHERE family_id = ? AND id = ?)`,
} as const;

export const toDevice = (row: DeviceRow | null) =>
  row ? { familyId: row.family_id, token: row.token, revoked: row.revoked === 1, lastSeenDay: row.last_seen_day } : null;

export const toPairedDevices = (rows: readonly PairedDeviceRow[]): readonly PairedDevice[] =>
  rows.map((row) => ({ id: row.id, name: row.name, pairedDay: row.first_seen_day, lastSeenDay: row.last_seen_day }));
