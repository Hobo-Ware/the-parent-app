/**
 * Curator session logic, kept out of the Svelte components (which stay thin per
 * .agents/rules/ui.md). It owns the whitelist + signing key, and every change
 * re-signs and pushes the bundle to the Sync Core. Pure of any UI framework, so
 * it is unit-tested headlessly.
 *
 * The identity is durable when a store is supplied: the same family and signing
 * key are reused across restarts, so devices paired earlier keep verifying. A
 * persisted identity the server no longer honors is discarded rather than
 * retried, which is what makes a wiped or in-memory backend recoverable.
 */
import { type SyncClient } from '@the-parent-app/api-client';
import {
  buildBundle,
  exportSigningKey,
  exportVerifyKey,
  generateSigningKeyPair,
  importSigningKey,
  importVerifyKey,
  signBundle,
  verifyBundle,
} from '@the-parent-app/core/bundle';
import {
  CURATOR_STATE_VERSION,
  type CuratorState,
  type CuratorStateStore,
} from '@the-parent-app/core/curatorState';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { PARENT_LINK_VERSION, type ParentLink } from '@the-parent-app/core/parentLink';
import {
  addEntry,
  emptyWhitelist,
  fromEntries,
  listEntries,
  removeEntry,
  type Whitelist,
} from '@the-parent-app/core/whitelist';
import { type PairingPayload } from '@the-parent-app/core/pairing';
import {
  type AccessRequest,
  type DecideAccessRequest,
  type LookupResponse,
  type PushConfigResponse,
  type PushSubscriptionRequest,
  type PairedDevice,
  type WatchTimeResponse,
} from '@the-parent-app/sync-protocol/messages';

export interface CuratorSession {
  readonly familyId: string;
  entries(): readonly WhitelistEntry[];
  add(entry: WhitelistEntry): Promise<void>;
  addMany(entries: readonly WhitelistEntry[]): Promise<void>;
  remove(id: string): Promise<void>;
  pair(): Promise<PairingPayload>;
  parentLink(): Promise<ParentLink>;
  listRequests(): Promise<AccessRequest[]>;
  decideRequest(requestId: string, status: DecideAccessRequest['status']): Promise<AccessRequest>;
  deleteRequest(requestId: string): Promise<void>;
  lookup(url: string): Promise<LookupResponse | null>;
  pushConfig(): Promise<PushConfigResponse>;
  subscribePush(subscription: PushSubscriptionRequest): Promise<void>;
  unsubscribePush(endpoint: string): Promise<void>;
  watchTime(): Promise<WatchTimeResponse>;
  devices(): Promise<readonly PairedDevice[]>;
  disconnectDevice(deviceId: string): Promise<void>;
}

interface Identity {
  readonly familyId: string;
  readonly ownerToken: string;
  readonly privateKey: CryptoKey;
  readonly publicKey: CryptoKey;
  readonly whitelist: Whitelist;
}

type IdentityKeys = Pick<Identity, 'privateKey' | 'publicKey'>;

interface SessionDeps {
  client: SyncClient;
  store?: CuratorStateStore;
  now?: () => number;
}

async function importKeys(
  state: Pick<CuratorState, 'signingKey' | 'verifyKey'>,
): Promise<IdentityKeys | null> {
  try {
    return {
      privateKey: await importSigningKey(state.signingKey),
      publicKey: await importVerifyKey(state.verifyKey),
    };
  } catch {
    // Unusable key material is indistinguishable from having no saved identity.
    return null;
  }
}

async function restoreIdentity({
  client,
  store,
}: {
  client: SyncClient;
  store: CuratorStateStore;
}): Promise<Identity | null> {
  const state = await store.load();
  if (!state) return null;

  const honored = await client.familyExists({
    familyId: state.familyId,
    ownerToken: state.ownerToken,
  });
  if (!honored) return null;

  const keys = await importKeys(state);
  if (!keys) return null;

  return {
    familyId: state.familyId,
    ownerToken: state.ownerToken,
    ...keys,
    whitelist: fromEntries(state.entries),
  };
}

async function createIdentity(client: SyncClient, signupSecret?: string): Promise<Identity> {
  const { familyId, ownerToken } = await client.createFamily({ signupSecret });
  const { privateKey, publicKey } = await generateSigningKeyPair();
  return { familyId, ownerToken, privateKey, publicKey, whitelist: emptyWhitelist() };
}

async function openSession(
  identity: Identity,
  { client, store, now = () => Date.now() }: SessionDeps,
): Promise<CuratorSession> {
  const { familyId, ownerToken, privateKey } = identity;
  const owner = { familyId, ownerToken };
  const verifyKey = await exportVerifyKey(identity.publicKey);
  let whitelist = identity.whitelist;

  async function persist(): Promise<void> {
    if (!store) return;
    await store.save({
      version: CURATOR_STATE_VERSION,
      familyId,
      ownerToken,
      signingKey: await exportSigningKey(privateKey),
      verifyKey,
      entries: [...listEntries(whitelist)],
    });
  }

  async function publish(): Promise<void> {
    const signedBundle = await signBundle(
      buildBundle({ familyId, issuedAtMs: now(), whitelist }),
      privateKey,
    );
    await client.pushBundle({ familyId, ownerToken, signedBundle });
  }

  await persist();

  return {
    familyId,
    entries: () => listEntries(whitelist),
    async add(entry) {
      whitelist = addEntry(whitelist, entry);
      await publish();
      await persist();
    },
    async addMany(entries) {
      if (entries.length === 0) return;
      whitelist = entries.reduce(addEntry, whitelist);
      await publish();
      await persist();
    },
    async remove(id) {
      whitelist = removeEntry(whitelist, id);
      await publish();
      await persist();
    },
    async pair() {
      const grant = await client.pairDevice(owner);
      return { ...grant, publicKey: verifyKey };
    },
    async parentLink() {
      return {
        version: PARENT_LINK_VERSION,
        familyId,
        ownerToken,
        signingKey: await exportSigningKey(privateKey),
        verifyKey,
      };
    },
    listRequests: () => client.listRequests(owner),
    decideRequest: (requestId, status) => client.decideRequest({ ...owner, requestId, status }),
    deleteRequest: (requestId) => client.deleteRequest({ ...owner, requestId }),
    lookup: (url) => client.lookup({ ...owner, url }),
    pushConfig: () => client.pushConfig(owner),
    subscribePush: (subscription) => client.subscribePush({ ...owner, subscription }),
    unsubscribePush: (endpoint) => client.unsubscribePush({ ...owner, endpoint }),
    watchTime: () => client.watchTime(owner),
    devices: () => client.listDevices(owner),
    disconnectDevice: (deviceId) => client.disconnectDevice({ ...owner, deviceId }),
  };
}

/** Restores the saved identity, or creates a new family when there is none to restore. */
export async function createCuratorSession({
  signupSecret,
  ...deps
}: SessionDeps & { signupSecret?: string }): Promise<CuratorSession> {
  const identity =
    (deps.store ? await restoreIdentity({ client: deps.client, store: deps.store }) : null) ??
    (await createIdentity(deps.client, signupSecret));
  return openSession(identity, deps);
}

/** Null when nothing is saved or the server no longer honors what is. Never creates a family. */
export async function restoreCuratorSession(
  deps: SessionDeps & { store: CuratorStateStore },
): Promise<CuratorSession | null> {
  const identity = await restoreIdentity({ client: deps.client, store: deps.store });
  return identity ? openSession(identity, deps) : null;
}

export type AdoptResult =
  | { readonly ok: true; readonly session: CuratorSession }
  | { readonly ok: false; readonly reason: 'unknown-family' | 'bad-keys' | 'bad-bundle' };

/**
 * Takes over a family from a parent link. The whitelist comes from the last
 * pushed bundle, and only if it verifies under the link's key.
 */
export async function adoptParentLink({
  link,
  ...deps
}: SessionDeps & { link: ParentLink }): Promise<AdoptResult> {
  const owner = { familyId: link.familyId, ownerToken: link.ownerToken };
  if (!(await deps.client.familyExists(owner))) return { ok: false, reason: 'unknown-family' };

  const keys = await importKeys(link);
  if (!keys) return { ok: false, reason: 'bad-keys' };

  const signed = await deps.client.pullOwnerBundle(owner);
  const whitelist = signed ? await verifyBundle(signed, keys.publicKey) : emptyWhitelist();
  if (!whitelist || (signed && signed.bundle.familyId !== link.familyId)) {
    return { ok: false, reason: 'bad-bundle' };
  }

  const session = await openSession({ ...owner, ...keys, whitelist }, deps);
  return { ok: true, session };
}
