import { type Device } from './store';

export type RequireDevice = (
  familyId: string,
  authHeader: string | undefined,
) => Promise<{ device: Device } | { error: string; status: 403 | 404 }>;
