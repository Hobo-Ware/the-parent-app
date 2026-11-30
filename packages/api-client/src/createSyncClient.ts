/**
 * Typed client for the Sync Core. Every app talks to the backend through this,
 * never raw fetch, so the wire contract lives in one place and responses are
 * validated before they are trusted. The fetch implementation is injected
 * (dependency injection) so it is testable in-process. See
 * .agents/rules/code-principles.md.
 */
import {
  AccessRequestListResponseSchema,
  AccessRequestResponseSchema,
  CreateFamilyResponseSchema,
  LookupResponseSchema,
  PairResponseSchema,
  PasskeySignInResponseSchema,
  PullBundleResponseSchema,
  PushConfigResponseSchema,
  PairedDeviceListSchema,
  SignupChallengeResponseSchema,
  WatchTimeResponseSchema,
  type PasskeySignInResponse,
  type PushConfigResponse,
  type PushSubscriptionRequest,
  type AccessRequest,
  type CreateAccessRequest,
  type CreateFamilyResponse,
  type DecideAccessRequest,
  type LookupResponse,
  type PairResponse,
  type PairedDevice,
  type SignedBundleMessage,
  type WatchTimeResponse,
} from '@the-parent-app/sync-protocol/messages';
import { solveSignupProof } from '@the-parent-app/core/signupProof';
import { SyncRequestError } from './SyncRequestError';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SyncClientConfig {
  readonly baseUrl: string;
  readonly fetch?: FetchLike;
  /** Required only when the deployment gates family creation. */
  readonly signupSecret?: string;
}

interface OwnerAuth {
  familyId: string;
  ownerToken: string;
}

interface DeviceAuth {
  familyId: string;
  deviceToken: string;
}

export interface SyncClient {
  /** A `signupSecret` here overrides the one the client was configured with. */
  createFamily(input?: { signupSecret?: string }): Promise<CreateFamilyResponse>;
  /** Whether this server only opens families for people holding its invite code. */
  inviteRequired(): Promise<boolean>;
  /** Whether the server still knows this family and accepts the owner token. */
  familyExists(input: { familyId: string; ownerToken: string }): Promise<boolean>;
  pairDevice(input: { familyId: string; ownerToken: string }): Promise<PairResponse>;
  listDevices(input: OwnerAuth): Promise<readonly PairedDevice[]>;
  disconnectDevice(input: OwnerAuth & { deviceId: string }): Promise<void>;
  pushBundle(input: {
    familyId: string;
    ownerToken: string;
    signedBundle: SignedBundleMessage;
  }): Promise<void>;
  pullBundle(input: { familyId: string; deviceToken: string }): Promise<SignedBundleMessage | null>;
  pullOwnerBundle(input: OwnerAuth): Promise<SignedBundleMessage | null>;
  createRequest(
    input: DeviceAuth & { request: CreateAccessRequest },
  ): Promise<{ request: AccessRequest; created: boolean }>;
  listMyRequests(input: DeviceAuth): Promise<AccessRequest[]>;
  listRequests(input: OwnerAuth): Promise<AccessRequest[]>;
  decideRequest(
    input: OwnerAuth & { requestId: string; status: DecideAccessRequest['status'] },
  ): Promise<AccessRequest>;
  deleteRequest(input: OwnerAuth & { requestId: string }): Promise<void>;
  /** Null when the server could not resolve the link (422). */
  lookup(input: OwnerAuth & { url: string }): Promise<LookupResponse | null>;
  /** WebAuthn creation options as JSON, for the browser's passkey prompt. */
  passkeyRegistrationOptions(input: OwnerAuth): Promise<WebAuthnOptionsJSON>;
  registerPasskey(input: OwnerAuth & { response: object; vault: string }): Promise<void>;
  /** WebAuthn request options as JSON, for the browser's passkey prompt. */
  passkeySignInOptions(): Promise<WebAuthnOptionsJSON>;
  passkeySignIn(input: { response: object }): Promise<PasskeySignInResponse>;
  /** Whether the server can send push notifications, and the key a browser subscribes with. */
  pushConfig(input: OwnerAuth): Promise<PushConfigResponse>;
  subscribePush(input: OwnerAuth & { subscription: PushSubscriptionRequest }): Promise<void>;
  unsubscribePush(input: OwnerAuth & { endpoint: string }): Promise<void>;
  watchTime(input: OwnerAuth): Promise<WatchTimeResponse>;
}

export type WebAuthnOptionsJSON = Record<string, unknown> & { readonly challenge: string };

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function createSyncClient({ baseUrl, fetch, signupSecret }: SyncClientConfig): SyncClient {
  const fetchImpl: FetchLike = fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function request(path: string, init?: RequestInit): Promise<Response> {
    const res = await fetchImpl(`${baseUrl}${path}`, init);
    if (!res.ok) {
      throw new SyncRequestError({ method: init?.method ?? 'GET', path, status: res.status });
    }
    return res;
  }

  async function signupChallenge() {
    return SignupChallengeResponseSchema.parse(await (await request('/families/challenge')).json());
  }

  return {
    async createFamily(input) {
      const secret = input?.signupSecret ?? signupSecret;
      const { challenge, bits } = await signupChallenge();
      const nonce = await solveSignupProof({ challenge, bits });
      const res = await request('/families', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(secret ? bearer(secret) : {}) },
        body: JSON.stringify({ challenge, nonce }),
      });
      return CreateFamilyResponseSchema.parse(await res.json());
    },

    async passkeyRegistrationOptions({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/passkeys/options`, {
        method: 'POST',
        headers: bearer(ownerToken),
      });
      return (await res.json()) as WebAuthnOptionsJSON;
    },

    async registerPasskey({ familyId, ownerToken, response, vault }) {
      await request(`/families/${familyId}/passkeys`, {
        method: 'POST',
        headers: { ...bearer(ownerToken), 'content-type': 'application/json' },
        body: JSON.stringify({ response, vault }),
      });
    },

    async passkeySignInOptions() {
      return (await (await request('/families/sign-in/options')).json()) as WebAuthnOptionsJSON;
    },

    async passkeySignIn({ response }) {
      const res = await request('/families/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ response }),
      });
      return PasskeySignInResponseSchema.parse(await res.json());
    },

    async watchTime({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/watch-time`, { headers: bearer(ownerToken) });
      return WatchTimeResponseSchema.parse(await res.json());
    },

    async pushConfig({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/push`, { headers: bearer(ownerToken) });
      return PushConfigResponseSchema.parse(await res.json());
    },

    async subscribePush({ familyId, ownerToken, subscription }) {
      await request(`/families/${familyId}/push/subscriptions`, {
        method: 'POST',
        headers: { ...bearer(ownerToken), 'content-type': 'application/json' },
        body: JSON.stringify(subscription),
      });
    },

    async unsubscribePush({ familyId, ownerToken, endpoint }) {
      await request(`/families/${familyId}/push/subscriptions`, {
        method: 'DELETE',
        headers: { ...bearer(ownerToken), 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
    },

    async inviteRequired() {
      return (await signupChallenge()).inviteRequired;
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
      throw new SyncRequestError({ method: 'GET', path: `/families/${familyId}`, status: res.status });
    },

    async pairDevice({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/devices`, {
        method: 'POST',
        headers: bearer(ownerToken),
      });
      return PairResponseSchema.parse(await res.json());
    },

    async listDevices({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/devices`, { headers: bearer(ownerToken) });
      return PairedDeviceListSchema.parse(await res.json()).devices;
    },

    async disconnectDevice({ familyId, ownerToken, deviceId }) {
      await request(`/families/${familyId}/devices/${encodeURIComponent(deviceId)}`, {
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

    async pullOwnerBundle({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/bundle/owner`, {
        headers: bearer(ownerToken),
      });
      return PullBundleResponseSchema.parse(await res.json()).signedBundle;
    },

    async createRequest({ familyId, deviceToken, request: body }) {
      const res = await request(`/families/${familyId}/requests`, {
        method: 'POST',
        headers: { ...bearer(deviceToken), 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const created = res.status === 201;
      return { request: AccessRequestResponseSchema.parse(await res.json()).request, created };
    },

    async listMyRequests({ familyId, deviceToken }) {
      const res = await request(`/families/${familyId}/my-requests`, {
        headers: bearer(deviceToken),
      });
      return AccessRequestListResponseSchema.parse(await res.json()).requests;
    },

    async listRequests({ familyId, ownerToken }) {
      const res = await request(`/families/${familyId}/requests`, {
        headers: bearer(ownerToken),
      });
      return AccessRequestListResponseSchema.parse(await res.json()).requests;
    },

    async decideRequest({ familyId, ownerToken, requestId, status }) {
      const res = await request(`/families/${familyId}/requests/${encodeURIComponent(requestId)}`, {
        method: 'PATCH',
        headers: { ...bearer(ownerToken), 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      return AccessRequestResponseSchema.parse(await res.json()).request;
    },

    async deleteRequest({ familyId, ownerToken, requestId }) {
      await request(`/families/${familyId}/requests/${encodeURIComponent(requestId)}`, {
        method: 'DELETE',
        headers: bearer(ownerToken),
      });
    },

    async lookup({ familyId, ownerToken, url }) {
      const path = `/families/${familyId}/lookup?url=${encodeURIComponent(url)}`;
      const res = await fetchImpl(`${baseUrl}${path}`, { headers: bearer(ownerToken) });
      if (res.status === 422) return null;
      if (!res.ok) throw new SyncRequestError({ method: 'GET', path, status: res.status });
      return LookupResponseSchema.parse(await res.json());
    },
  };
}
