import { type AccessRequest } from './messages';

/** Pending first, then newest first, then by id so the order is total. */
export function compareRequests(a: AccessRequest, b: AccessRequest): number {
  const pendingFirst = Number(b.status === 'pending') - Number(a.status === 'pending');
  if (pendingFirst !== 0) return pendingFirst;
  if (a.createdAtMs !== b.createdAtMs) return b.createdAtMs - a.createdAtMs;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
