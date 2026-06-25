/**
 * Browser Guard rule core. Turns a whitelist into Manifest V3
 * declarativeNetRequest rules that enforce default-deny on web navigation: a
 * catch-all block, plus an allow rule per approved site/domain that overrides
 * it by priority. Pure and runtime-agnostic - the extension hands these to
 * chrome.declarativeNetRequest. See .agents/rules/product-principles.md §1.
 *
 * Only `website` and `domain` entries map to navigation rules. `youtube`, `app`,
 * and `contact` entries are enforced by other surfaces (the YouTube content
 * script, the launcher, Safe Contacts), so they are ignored here.
 */
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { listEntries, type Whitelist } from '@the-parent-app/core/whitelist';

export type NavResourceType = 'main_frame' | 'sub_frame';

export interface DnrRule {
  readonly id: number;
  readonly priority: number;
  readonly action: { readonly type: 'allow' | 'block' };
  readonly condition: {
    readonly resourceTypes: readonly NavResourceType[];
    readonly requestDomains?: readonly string[];
    readonly urlFilter?: string;
  };
}

const NAV: readonly NavResourceType[] = ['main_frame', 'sub_frame'];
const BLOCK_ALL_ID = 1;
const BLOCK_PRIORITY = 1;
const ALLOW_PRIORITY = 2;

/** The single catch-all rule: deny every navigation unless an allow overrides it. */
export function blockAllRule(): DnrRule {
  return {
    id: BLOCK_ALL_ID,
    priority: BLOCK_PRIORITY,
    action: { type: 'block' },
    condition: { resourceTypes: NAV },
  };
}

function allowRule(entry: WhitelistEntry, id: number): DnrRule | null {
  if (entry.kind === 'domain') {
    return {
      id,
      priority: ALLOW_PRIORITY,
      action: { type: 'allow' },
      condition: { resourceTypes: NAV, requestDomains: [entry.domain] },
    };
  }
  if (entry.kind === 'website') {
    return {
      id,
      priority: ALLOW_PRIORITY,
      action: { type: 'allow' },
      condition: { resourceTypes: NAV, urlFilter: entry.urlPattern },
    };
  }
  return null;
}

/**
 * Build the full rule set for a whitelist. Entries are sorted by their stable
 * id so rule ids are deterministic across runs (important for diffing dynamic
 * rule updates). The block rule is always present, so an empty whitelist blocks
 * everything - default-deny.
 */
export function buildRules(whitelist: Whitelist): readonly DnrRule[] {
  const navEntries = listEntries(whitelist)
    .filter((entry) => entry.kind === 'domain' || entry.kind === 'website')
    .sort((a, b) => entryId(a).localeCompare(entryId(b)));

  let nextId = BLOCK_ALL_ID + 1;
  const allows: DnrRule[] = [];
  for (const entry of navEntries) {
    const rule = allowRule(entry, nextId);
    if (rule) {
      allows.push(rule);
      nextId += 1;
    }
  }

  return [blockAllRule(), ...allows];
}
