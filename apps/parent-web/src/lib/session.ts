/**
 * Curator session logic, kept out of the Svelte components (which stay thin per
 * .agents/rules/ui.md). It owns the whitelist + signing key, and every change
 * re-signs and pushes the bundle to the Sync Core. Pure of any UI framework, so
 * it is unit-tested headlessly.
 */
import { type SyncClient } from '@the-parent-app/api-client';
import {
  buildBundle,
  exportVerifyKey,
  generateSigningKeyPair,
  signBundle,
} from '@the-parent-app/core/bundle';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import {
  addEntry,
  emptyWhitelist,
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

export async function createCuratorSession({
  client,
  now = () => Date.now(),
}: {
  client: SyncClient;
  now?: () => number;
}): Promise<CuratorSession> {
  const { familyId, ownerToken } = await client.createFamily();
  const keys = await generateSigningKeyPair();
  let whitelist: Whitelist = emptyWhitelist();

  async function publish(): Promise<void> {
    const signedBundle = await signBundle(
      buildBundle({ familyId, issuedAtMs: now(), whitelist }),
      keys.privateKey,
    );
    await client.pushBundle({ familyId, ownerToken, signedBundle });
  }

  return {
    familyId,
    entries: () => listEntries(whitelist),
    async add(entry) {
      whitelist = addEntry(whitelist, entry);
      await publish();
    },
    async remove(id) {
      whitelist = removeEntry(whitelist, id);
      await publish();
    },
    async pair() {
      const grant = await client.pairDevice({ familyId, ownerToken });
      const publicKey = await exportVerifyKey(keys.publicKey);
      return { ...grant, publicKey };
    },
  };
}
