import { describe, expect, test } from 'bun:test';
import { parseWorkerMessage, WORKER_MESSAGE, workerMessage } from './workerMessage';

describe('parent-web: service worker messages', () => {
  test('should read back the messages the worker sends', () => {
    expect(parseWorkerMessage(workerMessage(WORKER_MESSAGE.newRequest))).toBe('new-request');
    expect(parseWorkerMessage(workerMessage(WORKER_MESSAGE.showRequests))).toBe('show-requests');
  });

  test('should ignore anything else posted to the page', () => {
    for (const data of [null, undefined, 'new-request', 7, {}, { type: 'other' }, { type: 5 }]) {
      expect(parseWorkerMessage(data)).toBeNull();
    }
  });
});
