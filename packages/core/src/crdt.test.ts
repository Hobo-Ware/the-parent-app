import { describe, expect, test } from 'bun:test';
import { entryId, type WhitelistEntry } from './entry';
import {
  addToDoc,
  cloneDoc,
  docToWhitelist,
  initWhitelistDoc,
  loadDoc,
  mergeDocs,
  removeFromDoc,
  saveDoc,
} from './crdt';
import { isEntryAllowed, listEntries } from './whitelist';

const meta = { title: 'Approved', addedAtMs: 1, addedBy: 'parent' };
const channel: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };
const playlist: WhitelistEntry = { kind: 'youtube', target: 'playlist', refId: 'pl1', ...meta };
const app: WhitelistEntry = { kind: 'app', packageId: 'com.x', ...meta };

describe('core: whitelist CRDT', () => {
  test('add then project to a whitelist', () => {
    const doc = addToDoc(initWhitelistDoc(), channel);
    expect(isEntryAllowed(docToWhitelist(doc), channel)).toBe(true);
  });

  test('remove revokes', () => {
    const doc = removeFromDoc(addToDoc(initWhitelistDoc(), channel), entryId(channel));
    expect(isEntryAllowed(docToWhitelist(doc), channel)).toBe(false);
  });

  test('concurrent edits on two replicas merge deterministically', () => {
    const base = addToDoc(initWhitelistDoc(), channel);
    const replicaA = addToDoc(cloneDoc(base), playlist);
    const replicaB = addToDoc(cloneDoc(base), app);

    const merged1 = mergeDocs(replicaA, replicaB);
    const merged2 = mergeDocs(replicaB, replicaA);

    const ids1 = listEntries(docToWhitelist(merged1)).map(entryId).sort();
    const ids2 = listEntries(docToWhitelist(merged2)).map(entryId).sort();
    expect(ids1).toEqual(ids2);
    expect(ids1).toEqual(['app:com.x', 'yt:channel:abc', 'yt:playlist:pl1']);
  });

  test('save -> load round-trips', () => {
    const doc = addToDoc(addToDoc(initWhitelistDoc(), channel), app);
    const restored = loadDoc(saveDoc(doc));
    expect(listEntries(docToWhitelist(restored)).map(entryId).sort()).toEqual([
      'app:com.x',
      'yt:channel:abc',
    ]);
  });
});
