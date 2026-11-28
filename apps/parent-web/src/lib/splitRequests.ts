import { compareRequests } from '@the-parent-app/sync-protocol/compareRequests';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';

export interface SplitRequests {
  readonly pending: readonly AccessRequest[];
  readonly history: readonly AccessRequest[];
}

const decidedOrCreated = (r: AccessRequest) => r.decidedAtMs ?? r.createdAtMs;

export function splitRequests(requests: readonly AccessRequest[]): SplitRequests {
  const sorted = [...requests].sort(compareRequests);
  return {
    pending: sorted.filter((r) => r.status === 'pending'),
    history: sorted
      .filter((r) => r.status !== 'pending')
      .sort((a, b) => decidedOrCreated(b) - decidedOrCreated(a)),
  };
}
