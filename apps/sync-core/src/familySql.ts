export interface FamilyRow {
  readonly id: string;
  readonly owner_token: string;
}

export const FAMILY_SQL = {
  insert: 'INSERT INTO families (id, owner_token) VALUES (?, ?)',
  get: 'SELECT id, owner_token FROM families WHERE id = ?',
} as const;

export const toFamily = (row: FamilyRow | null) =>
  row ? { id: row.id, ownerToken: row.owner_token } : null;
