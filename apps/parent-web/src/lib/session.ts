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
} from '@the-parent-app/core/bundle';
import {
  CURATOR_STATE_VERSION,
  type CuratorState,
  type CuratorStateStore,
} from '@the-parent-app/core/curatorState';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import {
  addEntry,
  emptyWhitelist,
  fromEntries,
  listEntries,
  removeEntry,
  type Whitelist,
} from '@the-parent-app/core/whitelist';
import { type PairingPayload } from '@the-parent-app/core/pairing';

export interface CuratorSession {
  readonly familyId: string;
  entries(): readonly WhitelistEntry[];
  add(entry: WhitelistEntry): Promise<void>;
  remove(id: string): Promise<void>;
  pair(): Promise<PairingPayload>;
}

interface Identity {
  readonly familyId: string;
  readonly ownerToken: string;
  readonly privateKey: CryptoKey;
  readonly publicKey: CryptoKey;
  readonly whitelist: Whitelist;
}

type IdentityKeys = Pick<Identity, 'privateKey' | 'publicKey'>;

async function importKeys(state: CuratorState): Promise<IdentityKeys | null> {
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

async function createIdentity(client: SyncClient): Promise<Identity> {
  const { familyId, ownerToken } = await client.createFamily();
  const { privateKey, publicKey } = await generateSigningKeyPair();
  return { familyId, ownerToken, privateKey, publicKey, whitelist: emptyWhitelist() };
}

export async function createCuratorSession({
  client,
  store,
  now = () => Date.now(),
}: {
  client: SyncClient;
  store?: CuratorStateStore;
  now?: () => number;
}): Promise<CuratorSession> {
  const identity =
    (store ? await restoreIdentity({ client, store }) : null) ?? (await createIdentity(client));
  const { familyId, ownerToken, privateKey } = identity;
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
    async remove(id) {
      whitelist = removeEntry(whitelist, id);
      await publish();
      await persist();
    },
    async pair() {
      const grant = await client.pairDevice({ familyId, ownerToken });
      return { ...grant, publicKey: verifyKey };
    },
  };
}
