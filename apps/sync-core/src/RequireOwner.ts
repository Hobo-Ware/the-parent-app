import { type Family } from './store';

export type RequireOwner = (
  familyId: string,
  authHeader: string | undefined,
) => Promise<{ family: Family } | { error: string; status: 401 | 404 }>;
