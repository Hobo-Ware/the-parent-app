import { describe, expect, test } from 'bun:test';
import { CURATOR_STATE_VERSION, parseCuratorState, type CuratorState } from './curatorState';

const state: CuratorState = {
  version: CURATOR_STATE_VERSION,
  familyId: 'fam-1',
  ownerToken: 'owner-token',
  signingKey: 'signing-key',
  verifyKey: 'verify-key',
  entries: [
    { kind: 'youtube', target: 'channel', refId: 'abc', title: 'A', addedAtMs: 1, addedBy: 'parent' },
  ],
};

describe('core: curator state', () => {
  test('round-trips through a JSON boundary', () => {
    expect(parseCuratorState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  test('rejects a state from an older version', () => {
    expect(parseCuratorState({ ...state, version: 0 })).toBeNull();
  });

  test('rejects state missing the credentials needed to curate', () => {
    expect(parseCuratorState({ ...state, ownerToken: '' })).toBeNull();
    expect(parseCuratorState({ ...state, signingKey: undefined })).toBeNull();
  });

  test('rejects state carrying an entry that is not a valid whitelist entry', () => {
    expect(parseCuratorState({ ...state, entries: [{ kind: 'youtube' }] })).toBeNull();
  });

  test('yields null for junk rather than throwing', () => {
    expect(parseCuratorState(null)).toBeNull();
    expect(parseCuratorState('not-an-object')).toBeNull();
  });
});
