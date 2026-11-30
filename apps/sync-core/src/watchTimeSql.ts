import { type ChannelWatchTime } from '@the-parent-app/sync-protocol/messages';

export interface ChannelWatchTimeRow {
  readonly channel_id: string;
  readonly channel_title: string;
  readonly seconds: number;
}

export const WATCH_TIME_SQL = {
  create: `CREATE TABLE IF NOT EXISTS watch_time (family_id TEXT NOT NULL, day TEXT NOT NULL, channel_id TEXT NOT NULL, channel_title TEXT NOT NULL, seconds INTEGER NOT NULL, PRIMARY KEY (family_id, day, channel_id))`,
  add: `INSERT INTO watch_time (family_id, day, channel_id, channel_title, seconds) VALUES (?, ?, ?, ?, ?) ON CONFLICT (family_id, day, channel_id) DO UPDATE SET seconds = MIN(86400, seconds + excluded.seconds), channel_title = excluded.channel_title`,
  prune: 'DELETE FROM watch_time WHERE family_id = ? AND day < ?',
  list: `SELECT channel_id, SUM(seconds) AS seconds, (SELECT latest.channel_title FROM watch_time latest WHERE latest.family_id = w.family_id AND latest.channel_id = w.channel_id ORDER BY latest.day DESC LIMIT 1) AS channel_title FROM watch_time w WHERE family_id = ? AND day >= ? GROUP BY family_id, channel_id ORDER BY seconds DESC, channel_id`,
} as const;

export const toChannelWatchTime = (rows: readonly ChannelWatchTimeRow[]): readonly ChannelWatchTime[] =>
  rows.map((row) => ({ channelId: row.channel_id, channelTitle: row.channel_title, seconds: row.seconds }));
