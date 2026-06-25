/**
 * The smallest possible expression of the whole product: nothing is allowed
 * until it was explicitly let in. Everything else in the suite is built on top
 * of this one guarantee. See .agents/rules/product-principles.md §1.
 */

export type WhitelistEntryId = string;

export interface Whitelist {
  readonly allowed: ReadonlySet<WhitelistEntryId>;
}

export function emptyWhitelist(): Whitelist {
  return { allowed: new Set<WhitelistEntryId>() };
}

export function isAllowed(whitelist: Whitelist, id: WhitelistEntryId): boolean {
  return whitelist.allowed.has(id);
}
