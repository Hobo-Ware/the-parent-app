/**
 * Browser adapter for the curator's durable identity. The core defines the shape
 * and the port; this is the platform side effect (see .agents/rules/domain-core.md).
 *
 * Trade-off, stated plainly per .agents/rules/safety-compliance.md: localStorage
 * holds the owner token and an extractable signing key, so any script running on
 * this origin could lift them and sign whitelists for the family. The parent
 * dashboard ships no third-party scripts, which is what makes that acceptable for
 * now. Moving to a non-extractable IndexedDB key is a swap of this file alone.
 */
import {
  parseCuratorState,
  type CuratorStateStore,
} from '@the-parent-app/core/curatorState';

const STORAGE_KEY = 'tpa-curator-state';

export function hasStoredCuratorState(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function createCuratorStateStore(): CuratorStateStore {
  return {
    load(): Promise<ReturnType<typeof parseCuratorState>> {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return Promise.resolve(raw ? parseCuratorState(JSON.parse(raw)) : null);
      } catch {
        // Unavailable or corrupt storage means no identity, hence a fresh family.
        return Promise.resolve(null);
      }
    },
    save(state): Promise<void> {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage unavailable (private mode); the session still works, just not
        // across reloads.
      }
      return Promise.resolve();
    },
  };
}
