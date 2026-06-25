/**
 * The whitelist: the single source of truth for what a child may access.
 * Default-deny - an id is allowed only if an entry for it was explicitly added.
 * All operations are pure and return a new whitelist. See
 * .agents/rules/product-principles.md §1.
 */
import { entryId, type WhitelistEntry, type WhitelistEntryId } from './entry';

export type { WhitelistEntryId };

export interface Whitelist {
  readonly entries: ReadonlyMap<string, WhitelistEntry>;
}

export function emptyWhitelist(): Whitelist {
  return { entries: new Map() };
}

export function addEntry(whitelist: Whitelist, entry: WhitelistEntry): Whitelist {
  const entries = new Map(whitelist.entries);
  entries.set(entryId(entry), entry);
  return { entries };
}

export function removeEntry(whitelist: Whitelist, id: string): Whitelist {
  if (!whitelist.entries.has(id)) return whitelist;
  const entries = new Map(whitelist.entries);
  entries.delete(id);
  return { entries };
}

export function isAllowed(whitelist: Whitelist, id: string): boolean {
  return whitelist.entries.has(id);
}

export function isEntryAllowed(whitelist: Whitelist, entry: WhitelistEntry): boolean {
  return whitelist.entries.has(entryId(entry));
}

export function listEntries(whitelist: Whitelist): readonly WhitelistEntry[] {
  return [...whitelist.entries.values()];
}

export function fromEntries(entries: readonly WhitelistEntry[]): Whitelist {
  return entries.reduce(addEntry, emptyWhitelist());
}
