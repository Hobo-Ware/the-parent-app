/**
 * Consumer surface. It may read the whitelist via the core, and nothing more.
 * It does not - and by the boundary lint, cannot - import any curator-only
 * package. The child sees only what was let in.
 */
import { isAllowed, type Whitelist } from '@the-parent-app/core/whitelist';

export function canPlay(whitelist: Whitelist, id: string): boolean {
  return isAllowed(whitelist, id);
}
