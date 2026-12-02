import { SignedBundleSchema } from '@the-parent-app/sync-protocol/messages';

export interface BundleRow {
  readonly signed: string;
}

export const BUNDLE_SQL = {
  upsert: 'INSERT OR REPLACE INTO bundles (family_id, signed) VALUES (?, ?)',
  get: 'SELECT signed FROM bundles WHERE family_id = ?',
} as const;

export function toSignedBundle(row: BundleRow | null) {
  if (!row) return null;
  const parsed = SignedBundleSchema.safeParse(JSON.parse(row.signed));
  return parsed.success ? parsed.data : null;
}
