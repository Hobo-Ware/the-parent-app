/**
 * The Child app's brain. A consumer surface: it pairs (via a scanned payload),
 * pulls the latest signed bundle, verifies it against the family public key the
 * pairing carried, and exposes only the approved items. It imports the core and
 * the sync client - never a curator package (the boundary lint enforces this).
 *
 * Default-deny by construction: an unverifiable bundle yields null (nothing to
 * play), and only explicitly approved entries are ever surfaced.
 */
import { importVerifyKey, verifyBundle } from '@the-parent-app/core/bundle';
import { type WhitelistEntry } from '@the-parent-app/core/entry';
import { type PairingPayload } from '@the-parent-app/core/pairing';
import { listEntries, type Whitelist } from '@the-parent-app/core/whitelist';
import { type SyncClient } from '@the-parent-app/api-client';

export interface ChildSession {
  /** Pull + verify the latest whitelist, or null if absent/untrusted. */
  sync(): Promise<Whitelist | null>;
  /**
   * The playable items to show in the grid: approved YouTube *videos* only.
   * A channel or playlist entry is a container, and a consumer never expands one
   * (.agents/rules/domain-core.md) - expansion happens at curate time and lands
   * in the whitelist as videos. Until it does, a container has nothing playable
   * behind it, and feeding its id to the player would render a dead tile.
   */
  approvedVideos(whitelist: Whitelist): readonly WhitelistEntry[];
}

export async function createChildSession({
  client,
  pairing,
}: {
  client: SyncClient;
  pairing: PairingPayload;
}): Promise<ChildSession> {
  const verifyKey = await importVerifyKey(pairing.publicKey);

  return {
    async sync() {
      const signed = await client.pullBundle({
        familyId: pairing.familyId,
        deviceToken: pairing.deviceToken,
      });
      if (!signed) return null;
      return verifyBundle(signed, verifyKey);
    },
    approvedVideos(whitelist) {
      return listEntries(whitelist).filter(
        (entry) => entry.kind === 'youtube' && entry.target === 'video',
      );
    },
  };
}
