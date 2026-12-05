export interface FamilyRow {
  readonly id: string;
  readonly owner_token: string;
  readonly owner_user_id: string | null;
}

const OWNED_FAMILY_IDS = 'SELECT id FROM families WHERE owner_user_id = ?';

export const FAMILY_SQL = {
  insert: 'INSERT INTO families (id, owner_token, owner_user_id) VALUES (?, ?, ?)',
  get: 'SELECT id, owner_token, owner_user_id FROM families WHERE id = ?',
  claim: 'UPDATE families SET owner_user_id = ? WHERE id = ? AND owner_user_id IS NULL',
  deleteOwned: [
    `DELETE FROM watch_time WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM push_subscriptions WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM access_requests WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM device_details WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM devices WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM bundles WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM vaults WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    `DELETE FROM passkeys WHERE family_id IN (${OWNED_FAMILY_IDS})`,
    'DELETE FROM families WHERE owner_user_id = ?',
  ],
} as const;

export const toFamily = (row: FamilyRow | null) =>
  row ? { id: row.id, ownerToken: row.owner_token, ownerUserId: row.owner_user_id } : null;
