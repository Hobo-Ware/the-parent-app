import { describe, expect, test } from 'bun:test';
import { type PushConfigResponse } from '@the-parent-app/sync-protocol/messages';
import {
  createPushController,
  type BrowserSubscription,
  type PushBrowser,
  type PushServer,
} from './pushNotifications';

const PUBLIC_KEY = 'BG4fq8YwCgxE0g0YEk19feXtg3fpuKugMCBXK-aI84BEyRrLPdoeqNB-9t8rJuNe3RJLIpWb43aeopV7VrNVxAg';
const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };

function setup({
  supported = true,
  registered = true,
  permission = 'default' as NotificationPermission,
  answer = 'granted' as NotificationPermission,
  config = { available: true, publicKey: PUBLIC_KEY } as PushConfigResponse,
  existing = false,
  serverOffline = false,
} = {}) {
  const log: string[] = [];
  let current: BrowserSubscription | null = existing ? makeSubscription() : null;
  let granted = permission;
  const subscribeOptions: { applicationServerKey: Uint8Array }[] = [];

  function makeSubscription(): BrowserSubscription {
    return {
      endpoint: 'https://push.example.com/e',
      toJSON: () => ({ endpoint: 'https://push.example.com/e', keys: KEYS }),
      unsubscribe: async () => {
        log.push('browser unsubscribe');
        current = null;
        return true;
      },
    };
  }

  const browser: PushBrowser = {
    supported: () => supported,
    permission: () => granted,
    requestPermission: async () => {
      log.push('ask permission');
      granted = answer;
      return answer;
    },
    pushManager: async () =>
      registered
        ? {
            getSubscription: async () => current,
            subscribe: async (options) => {
              subscribeOptions.push(options);
              current = makeSubscription();
              return current;
            },
          }
        : null,
  };
  const server: PushServer = {
    pushConfig: async () => config,
    subscribePush: async (subscription) => void log.push(`server subscribe ${subscription.endpoint}`),
    unsubscribePush: async (endpoint) => {
      if (serverOffline) throw new Error('offline');
      log.push(`server unsubscribe ${endpoint}`);
    },
  };
  return { controller: createPushController({ browser, server }), log, subscribeOptions };
}

describe('parent-web: push notifications switch', () => {
  test('should hide the switch where the browser cannot do push or there is no worker', async () => {
    expect(await setup({ supported: false }).controller.status()).toBe('unsupported');
    expect(await setup({ registered: false }).controller.status()).toBe('unsupported');
  });

  test('should hide the switch when the server has no push keys', async () => {
    expect(await setup({ config: { available: false } }).controller.status()).toBe('unavailable');
  });

  test('should report off, blocked or on from permission and subscription', async () => {
    expect(await setup().controller.status()).toBe('off');
    expect(await setup({ permission: 'denied' }).controller.status()).toBe('blocked');
    expect(await setup({ permission: 'granted' }).controller.status()).toBe('off');
    expect(await setup({ permission: 'granted', existing: true }).controller.status()).toBe('on');
  });

  test('should ask permission only when enabling, then subscribe and tell the server', async () => {
    const { controller, log, subscribeOptions } = setup();
    expect(await controller.status()).toBe('off');
    expect(log).toEqual([]);

    expect(await controller.enable()).toBe('on');
    expect(log).toEqual(['ask permission', 'server subscribe https://push.example.com/e']);
    expect(subscribeOptions).toHaveLength(1);
    expect(subscribeOptions[0]?.applicationServerKey).toHaveLength(65);
  });

  test('should not subscribe when permission is refused or dismissed', async () => {
    const refused = setup({ answer: 'denied' });
    expect(await refused.controller.enable()).toBe('blocked');
    expect(refused.log).toEqual(['ask permission']);

    const dismissed = setup({ answer: 'default' });
    expect(await dismissed.controller.enable()).toBe('off');
    expect(dismissed.subscribeOptions).toEqual([]);
  });

  test('should reuse an existing browser subscription instead of subscribing again', async () => {
    const { controller, subscribeOptions, log } = setup({ permission: 'granted', existing: true });
    expect(await controller.enable()).toBe('on');
    expect(subscribeOptions).toEqual([]);
    expect(log).toContain('server subscribe https://push.example.com/e');
  });

  test('should unsubscribe the browser and the server when switched off', async () => {
    const { controller, log } = setup({ permission: 'granted', existing: true });
    expect(await controller.disable()).toBe('off');
    expect(log).toEqual(['server unsubscribe https://push.example.com/e', 'browser unsubscribe']);
    expect(await controller.status()).toBe('off');
  });

  test('should still unsubscribe the browser when the server cannot be reached', async () => {
    const { controller, log } = setup({
      permission: 'granted',
      existing: true,
      serverOffline: true,
    });
    expect(await controller.disable()).toBe('off');
    expect(log).toEqual(['browser unsubscribe']);
  });

  test('should do nothing to switch off when there is no subscription', async () => {
    const { controller, log } = setup();
    expect(await controller.disable()).toBe('off');
    expect(log).toEqual([]);
  });
});
