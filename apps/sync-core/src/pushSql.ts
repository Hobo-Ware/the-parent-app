import { type StoredPushSubscription } from './store';

export interface PushSubscriptionRow {
  readonly family_id: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly created_at_ms: number;
}

const COLUMNS = 'family_id, endpoint, p256dh, auth, created_at_ms';

export const PUSH_SQL = {
  create: `CREATE TABLE IF NOT EXISTS push_subscriptions (family_id TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at_ms INTEGER NOT NULL, PRIMARY KEY (family_id, endpoint))`,
  upsert: `INSERT OR REPLACE INTO push_subscriptions (${COLUMNS}) VALUES (?, ?, ?, ?, ?)`,
  list: `SELECT ${COLUMNS} FROM push_subscriptions WHERE family_id = ? ORDER BY created_at_ms, endpoint`,
  delete: 'DELETE FROM push_subscriptions WHERE family_id = ? AND endpoint = ?',
} as const;

export const pushParams = (subscription: StoredPushSubscription) =>
  [
    subscription.familyId,
    subscription.endpoint,
    subscription.p256dh,
    subscription.auth,
    subscription.createdAtMs,
  ] as const;

export const toPushSubscriptions = (
  rows: readonly PushSubscriptionRow[],
): readonly StoredPushSubscription[] =>
  rows.map((row) => ({
    familyId: row.family_id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    createdAtMs: row.created_at_ms,
  }));
