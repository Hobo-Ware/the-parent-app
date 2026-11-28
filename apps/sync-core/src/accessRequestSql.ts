/**
 * The access-request statements and row mapping shared by the bun:sqlite and D1
 * adapters, so both targets issue the exact same SQL.
 */
import {
  AccessRequestSchema,
  type AccessRequest,
} from '@the-parent-app/sync-protocol/messages';
import { type StoredAccessRequest } from './store';

export interface AccessRequestRow {
  readonly id: string;
  readonly target: string;
  readonly ref_id: string;
  readonly title: string;
  readonly channel_title: string | null;
  readonly thumbnail_url: string | null;
  readonly status: string;
  readonly created_at_ms: number;
  readonly decided_at_ms: number | null;
}

const COLUMNS =
  'id, target, ref_id, title, channel_title, thumbnail_url, status, created_at_ms, decided_at_ms';
const ORDER_PENDING_THEN_NEWEST = "ORDER BY (status = 'pending') DESC, created_at_ms DESC, id ASC";

export const ACCESS_REQUEST_SQL = {
  insert:
    'INSERT INTO access_requests (id, family_id, device_token, target, ref_id, title, channel_title, thumbnail_url, status, created_at_ms, decided_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (family_id, target, ref_id) DO NOTHING',
  findByRef: `SELECT ${COLUMNS} FROM access_requests WHERE family_id = ? AND target = ? AND ref_id = ?`,
  findById: `SELECT ${COLUMNS} FROM access_requests WHERE family_id = ? AND id = ?`,
  countPending:
    "SELECT COUNT(*) AS n FROM access_requests WHERE family_id = ? AND status = 'pending'",
  listFamily: `SELECT ${COLUMNS} FROM access_requests WHERE family_id = ? ${ORDER_PENDING_THEN_NEWEST}`,
  listDevice: `SELECT ${COLUMNS} FROM access_requests WHERE family_id = ? AND device_token = ? ORDER BY created_at_ms DESC, id ASC`,
  decide: 'UPDATE access_requests SET status = ?, decided_at_ms = ? WHERE family_id = ? AND id = ?',
  delete: 'DELETE FROM access_requests WHERE family_id = ? AND id = ?',
  prune: 'DELETE FROM access_requests WHERE created_at_ms < ?',
} as const;

export function insertParams({
  familyId,
  deviceToken,
  request,
}: StoredAccessRequest): readonly (string | number | null)[] {
  return [
    request.id,
    familyId,
    deviceToken,
    request.target,
    request.refId,
    request.title,
    request.channelTitle ?? null,
    request.thumbnailUrl ?? null,
    request.status,
    request.createdAtMs,
    request.decidedAtMs ?? null,
  ];
}

/** A row that no longer matches the contract is treated as absent. */
export function toAccessRequest(row: AccessRequestRow | null): AccessRequest | null {
  if (!row) return null;
  const parsed = AccessRequestSchema.safeParse({
    id: row.id,
    target: row.target,
    refId: row.ref_id,
    title: row.title,
    channelTitle: row.channel_title ?? undefined,
    thumbnailUrl: row.thumbnail_url ?? undefined,
    status: row.status,
    createdAtMs: row.created_at_ms,
    decidedAtMs: row.decided_at_ms ?? undefined,
  });
  return parsed.success ? parsed.data : null;
}

export function toAccessRequests(rows: readonly AccessRequestRow[]): readonly AccessRequest[] {
  return rows.flatMap((row) => toAccessRequest(row) ?? []);
}
