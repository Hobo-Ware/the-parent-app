import { describe, expect, test } from 'bun:test';
import { requestNotification } from './requestNotification';

describe('parent-web: request notification', () => {
  test('should show the requested title under one tag per request', () => {
    expect(
      requestNotification({ kind: 'new-request', requestId: 'r1', title: 'Baby shark' }),
    ).toEqual({ title: 'New request', body: 'Baby shark', tag: 'request-r1' });
  });

  test('should fall back to a plain notice for a push it cannot read', () => {
    const plain = { title: 'New request', body: 'Open The Parent App to review it.', tag: 'request' };
    for (const data of [
      null,
      undefined,
      'text',
      {},
      { kind: 'other', requestId: 'r', title: 't' },
      { kind: 'new-request', title: 't' },
      { kind: 'new-request', requestId: 'r', title: 4 },
    ]) {
      expect(requestNotification(data)).toEqual(plain);
    }
  });
});
