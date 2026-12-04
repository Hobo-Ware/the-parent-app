import { type FamilyContact } from '@the-parent-app/core/familyContact';

export interface FamilyContactRow {
  readonly family_id: string;
  readonly email: string | null;
  readonly recovery_opt_in: number;
  readonly recovery_opt_in_changed_ms: number | null;
  readonly news_opt_in: number;
  readonly news_opt_in_changed_ms: number | null;
  readonly code_hash: string | null;
  readonly code_expires_ms: number | null;
  readonly code_attempts: number;
}

const COLUMNS =
  'family_id, email, recovery_opt_in, recovery_opt_in_changed_ms, news_opt_in, news_opt_in_changed_ms, code_hash, code_expires_ms, code_attempts';

export const FAMILY_CONTACT_SQL = {
  create: `CREATE TABLE IF NOT EXISTS family_contact (family_id TEXT PRIMARY KEY, email TEXT, recovery_opt_in INTEGER NOT NULL DEFAULT 0, recovery_opt_in_changed_ms INTEGER, news_opt_in INTEGER NOT NULL DEFAULT 0, news_opt_in_changed_ms INTEGER, code_hash TEXT, code_expires_ms INTEGER, code_attempts INTEGER NOT NULL DEFAULT 0)`,
  upsert: `INSERT OR REPLACE INTO family_contact (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  get: `SELECT ${COLUMNS} FROM family_contact WHERE family_id = ?`,
  delete: 'DELETE FROM family_contact WHERE family_id = ?',
  claimAttempt: `UPDATE family_contact SET code_attempts = code_attempts + 1 WHERE family_id = ? AND code_hash IS NOT NULL AND code_attempts < ? RETURNING ${COLUMNS}`,
  clearExpiredCodes:
    'UPDATE family_contact SET code_hash = NULL, code_expires_ms = NULL, code_attempts = 0 WHERE code_expires_ms <= ?',
  deleteEmpty: 'DELETE FROM family_contact WHERE email IS NULL AND code_hash IS NULL',
} as const;

export const contactParams = (familyId: string, contact: FamilyContact) =>
  [
    familyId,
    contact.email,
    contact.recoveryOptIn ? 1 : 0,
    contact.recoveryOptInChangedAtMs,
    contact.newsOptIn ? 1 : 0,
    contact.newsOptInChangedAtMs,
    contact.pending?.codeHash ?? null,
    contact.pending?.expiresAtMs ?? null,
    contact.pending?.attempts ?? 0,
  ] as const;

export function toFamilyContact(row: FamilyContactRow | null): FamilyContact | null {
  if (!row) return null;
  return {
    email: row.email,
    recoveryOptIn: row.recovery_opt_in === 1,
    recoveryOptInChangedAtMs: row.recovery_opt_in_changed_ms,
    newsOptIn: row.news_opt_in === 1,
    newsOptInChangedAtMs: row.news_opt_in_changed_ms,
    pending:
      row.code_hash === null || row.code_expires_ms === null
        ? null
        : { codeHash: row.code_hash, expiresAtMs: row.code_expires_ms, attempts: row.code_attempts },
  };
}
