import { type StoredPasskey } from './store';

export interface PasskeyRow {
  readonly credential_id: string;
  readonly family_id: string;
  readonly public_key: string;
  readonly counter: number;
  readonly transports: string;
  readonly vault: string;
  readonly created_at_ms: number;
}

const COLUMNS = 'credential_id, family_id, public_key, counter, transports, vault, created_at_ms';

export const PASSKEY_SQL = {
  insert: `INSERT INTO passkeys (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  find: `SELECT ${COLUMNS} FROM passkeys WHERE credential_id = ?`,
  listIds: 'SELECT credential_id FROM passkeys WHERE family_id = ? ORDER BY created_at_ms',
  updateCounter: 'UPDATE passkeys SET counter = ? WHERE credential_id = ?',
} as const;

export const passkeyParams = (passkey: StoredPasskey) =>
  [
    passkey.credentialId,
    passkey.familyId,
    passkey.publicKey,
    passkey.counter,
    JSON.stringify(passkey.transports),
    passkey.vault,
    passkey.createdAtMs,
  ] as const;

export function toPasskey(row: PasskeyRow | null): StoredPasskey | null {
  if (!row) return null;
  return {
    credentialId: row.credential_id,
    familyId: row.family_id,
    publicKey: row.public_key,
    counter: row.counter,
    transports: JSON.parse(row.transports) as string[],
    vault: row.vault,
    createdAtMs: row.created_at_ms,
  };
}
