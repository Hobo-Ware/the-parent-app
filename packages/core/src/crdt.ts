/**
 * The whitelist as a CRDT (Automerge), scoped to the allowlist document only.
 * Multiple parents can curate offline and merge deterministically. Entries are
 * add/remove map operations - an ideal fit for convergent merge. See
 * .agents/rules/domain-core.md.
 */
import * as Automerge from '@automerge/automerge';
import { entryId, type WhitelistEntry } from './entry';
import { fromEntries, type Whitelist } from './whitelist';

export interface WhitelistDoc {
  entries: Record<string, WhitelistEntry>;
}

export type WhitelistCrdt = Automerge.Doc<WhitelistDoc>;

export function initWhitelistDoc(): WhitelistCrdt {
  return Automerge.change(Automerge.init<WhitelistDoc>(), (doc) => {
    doc.entries = {};
  });
}

export function addToDoc(doc: WhitelistCrdt, entry: WhitelistEntry): WhitelistCrdt {
  return Automerge.change(doc, (draft) => {
    draft.entries[entryId(entry)] = entry;
  });
}

export function removeFromDoc(doc: WhitelistCrdt, id: string): WhitelistCrdt {
  return Automerge.change(doc, (draft) => {
    delete draft.entries[id];
  });
}

export function mergeDocs(a: WhitelistCrdt, b: WhitelistCrdt): WhitelistCrdt {
  return Automerge.merge(Automerge.clone(a), b);
}

/** A writable copy, as a second device's replica would be. */
export function cloneDoc(doc: WhitelistCrdt): WhitelistCrdt {
  return Automerge.clone(doc);
}

export function docToWhitelist(doc: WhitelistCrdt): Whitelist {
  return fromEntries(Object.values(doc.entries));
}

export function saveDoc(doc: WhitelistCrdt): Uint8Array {
  return Automerge.save(doc);
}

export function loadDoc(bytes: Uint8Array): WhitelistCrdt {
  return Automerge.load<WhitelistDoc>(bytes);
}
