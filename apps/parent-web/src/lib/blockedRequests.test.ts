import { describe, expect, test } from 'bun:test';
import { type BlockList } from '@the-parent-app/packs/blockLists';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { blockedRequests } from './blockedRequests';

const lists: BlockList[] = [
  {
    id: 'hype',
    title: 'Hype',
    blurb: '',
    channels: [{ channelId: 'UCX6OQ3DkcsbYNE6H8uQQuVA', name: 'MrBeast', title: 'MrBeast', handle: 'MrBeast', avatarUrl: '' }],
  },
  {
    id: 'toys',
    title: 'Toys',
    blurb: '',
    channels: [{ channelId: 'UCk8GzjMOrta8yxDcKfylJYw', name: 'Kids Diana Show', title: '✿ Kids Diana Show - Toys', handle: 'KidsDianaShow', avatarUrl: '' }],
  },
];

const request = (overrides: Partial<AccessRequest>): AccessRequest => ({
  id: 'r1',
  target: 'video',
  refId: 'vid',
  title: 'A video',
  status: 'pending',
  createdAtMs: 0,
  ...overrides,
});

describe('parent-web: blockedRequests', () => {
  test('should match a channel request by its id', () => {
    const hit = request({ target: 'channel', refId: 'UCX6OQ3DkcsbYNE6H8uQQuVA', title: 'Something else' });
    expect(blockedRequests({ requests: [hit], lists })).toEqual([hit]);
  });

  test('should match a video request by its channel name, ignoring case and symbols', () => {
    const hit = request({ channelTitle: 'Kids Diana Show' });
    const beast = request({ id: 'r2', channelTitle: 'mrbeast' });
    expect(blockedRequests({ requests: [hit, beast], lists })).toEqual([hit, beast]);
  });

  test('should leave other channels, decided requests and requests with no channel name alone', () => {
    const requests = [
      request({ channelTitle: 'SciShow Kids' }),
      request({ id: 'r2', channelTitle: 'MrBeast', status: 'denied' }),
      request({ id: 'r3' }),
    ];
    expect(blockedRequests({ requests, lists })).toEqual([]);
  });

  test('should match nothing when no list is switched on', () => {
    expect(blockedRequests({ requests: [request({ channelTitle: 'MrBeast' })], lists: [] })).toEqual([]);
  });
});
