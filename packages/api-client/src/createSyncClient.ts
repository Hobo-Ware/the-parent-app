/**
 * Typed client for the Sync Core. Every app talks to the backend through this,
 * never raw fetch, so the wire contract lives in one place and responses are
 * validated before they are trusted. The fetch implementation is injected
 * (dependency injection) so it is testable in-process. See
 * .agents/rules/code-principles.md.
 */
import {
  CreateFamilyResponseSchema,
  PairResponseSchema,
  PullBundleResponseSchema,
  type CreateFamilyResponse,
  type PairResponse,
  type SignedBundleMessage,
} from '@the-parent-app/sync-protocol/messages';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SyncClientConfig {
  readonly baseUrl: string;
  readonly fetch?: FetchLike;
  /** Required only when the deployment gates family creation. */
  readonly signupSecret?: string;
}

export interface SyncClient {
  createFamily(): Promise<CreateFamilyResponse>;
  /** Whether the server still knows this family and accepts the owner token. */
  familyExists(input: { familyId: string; ownerToken: string }): Promise<boolean>;
  pairDevice(input: { familyId: string; ownerToken: string }): Promise<PairResponse>;
  revokeDevice(input: { familyId: string; ownerToken: string; token: string }): Promise<void>;
  pushBundle(input: {
    familyId: string;
    ownerToken: string;
    signedBundle: SignedBundleMessage;
  }): Promise<void>;
  pullBundle(input: { familyId: string; deviceToken: string }): Promise<SignedBundleMessage | null>;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function createSyncClient({ baseUrl, fetch, signupSecret }: SyncClientConfig): SyncClient {
  const fetchImpl: FetchLike = fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function request(path: string, init?: RequestInit): Promise<Response> {
    const res = await fetchImpl(`${baseUrl}${path}`, init);
    if (!res.ok) {
      throw new Error(`sync request failed: ${init?.method ?? 'GET'} ${path} -> ${res.status}`);
    }
    return res;
  }

  return {
    async createFamily() {
      const res = await request('/families', {
        method: 'POST',
        headers: signupSecret ? bearer(signupSecret) : undefined,
      });
      return CreateFamilyResponseSchema.parse(await res.json());
    },

    /**
     * Only a missing family (404) or a rejected owner token (401) count as "gone".
     * Any other status throws, so an outage is never mistaken for a lost family -
     * the caller would otherwise abandon a still-valid identity.
     */
    async familyExists({ familyId, ownerToken }) {
      const res = await fetchImpl(`${baseUrl}/families/${familyId}`, {
        headers: bearer(ownerToken),
      });
      if (res.ok) return true;
      if (res.status === 401 || res.status === 404) return false;
      throw new Error(`sync request failed: GET /families/${familyId} -> ${res.status}`);
    },

    async pairDevice({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/devices`, {
        method: 'POST',
        headers: bearer(ownerToken),
      });
      return PairResponseSchema.parse(await res.json());
    },

    async revokeDevice({ familyId, ownerToken, token }) {
      await request(`/families/${familyId}/devices/${token}`, {
        method: 'DELETE',
        headers: bearer(ownerToken),
      });
    },

    async pushBundle({ familyId, ownerToken, signedBundle }) {
      await request(`/families/${familyId}/bundle`, {
        method: 'PUT',
        headers: { ...bearer(ownerToken), 'content-type': 'application/json' },
        body: JSON.stringify({ signedBundle }),
      });
    },

    async pullBundle({ familyId, deviceToken }) {
      const res = await request(`/families/${familyId}/bundle`, { headers: bearer(deviceToken) });
      return PullBundleResponseSchema.parse(await res.json()).signedBundle;
    },
  };
}
