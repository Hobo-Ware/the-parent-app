import { describe, expect, test } from 'bun:test';
import { createCloudflareEmailSender } from './cloudflareEmailSender';

describe('sync-core: cloudflare email sender', () => {
  test('should pass the message and the configured sender address to the binding', async () => {
    const calls: unknown[] = [];
    const sender = createCloudflareEmailSender({
      binding: {
        async send(message) {
          calls.push(message);
        },
      },
      from: 'noreply@example.com',
    });
    await sender.send({ to: 'user@example.com', subject: 'Hi', text: 'Body' });
    expect(calls).toEqual([
      { to: 'user@example.com', from: 'noreply@example.com', subject: 'Hi', text: 'Body' },
    ]);
  });

  test('should let a binding failure reach the caller', async () => {
    const sender = createCloudflareEmailSender({
      binding: {
        async send() {
          throw new Error('E_RATE_LIMIT_EXCEEDED');
        },
      },
      from: 'noreply@example.com',
    });
    expect(sender.send({ to: 'user@example.com', subject: 'Hi', text: 'Body' })).rejects.toThrow();
  });
});
