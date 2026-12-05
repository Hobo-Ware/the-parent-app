import { type StoredVault } from './store';

export interface VaultRow {
  readonly family_id: string;
  readonly credential_id: string;
  readonly vault: string;
  readonly created_at_ms: number;
}

export const VAULT_SQL = {
  create: `CREATE TABLE IF NOT EXISTS vaults (family_id TEXT NOT NULL, credential_id TEXT NOT NULL, vault TEXT NOT NULL, created_at_ms INTEGER NOT NULL, PRIMARY KEY (family_id, credential_id))`,
  upsert: `INSERT INTO vaults (family_id, credential_id, vault, created_at_ms) VALUES (?, ?, ?, ?) ON CONFLICT (family_id, credential_id) DO UPDATE SET vault = excluded.vault`,
  listForUser: `SELECT v.family_id, v.credential_id, v.vault, v.created_at_ms FROM vaults v JOIN families f ON f.id = v.family_id WHERE f.owner_user_id = ? ORDER BY v.created_at_ms, v.family_id, v.credential_id`,
} as const;

export const vaultParams = (vault: StoredVault) =>
  [vault.familyId, vault.credentialId, vault.vault, vault.createdAtMs] as const;

export const toVaults = (rows: readonly VaultRow[]): readonly StoredVault[] =>
  rows.map((row) => ({
    familyId: row.family_id,
    credentialId: row.credential_id,
    vault: row.vault,
    createdAtMs: row.created_at_ms,
  }));
