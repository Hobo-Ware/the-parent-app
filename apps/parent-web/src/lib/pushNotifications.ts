import {
  type PushConfigResponse,
  type PushSubscriptionRequest,
} from '@the-parent-app/sync-protocol/messages';

/** `off` and `on` are the switch; the rest explain why it is missing or locked. */
export type PushStatus = 'unsupported' | 'unavailable' | 'blocked' | 'off' | 'on';

export interface BrowserSubscription {
  readonly endpoint: string;
  toJSON(): { endpoint?: string; keys?: Record<string, string> };
  unsubscribe(): Promise<boolean>;
}

export interface BrowserPushManager {
  getSubscription(): Promise<BrowserSubscription | null>;
  subscribe(options: {
    userVisibleOnly: true;
    applicationServerKey: Uint8Array<ArrayBuffer>;
  }): Promise<BrowserSubscription>;
}

export interface PushBrowser {
  supported(): boolean;
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  /** Null when no service worker is registered, as on the dev server. */
  pushManager(): Promise<BrowserPushManager | null>;
}

export interface PushServer {
  pushConfig(): Promise<PushConfigResponse>;
  subscribePush(subscription: PushSubscriptionRequest): Promise<void>;
  unsubscribePush(endpoint: string): Promise<void>;
}

export interface PushController {
  status(): Promise<PushStatus>;
  /** Asks for notification permission, so call it only from the parent switching the switch on. */
  enable(): Promise<PushStatus>;
  disable(): Promise<PushStatus>;
}

const base64UrlToBytes = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

function toRequest(subscription: BrowserSubscription): PushSubscriptionRequest {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('browser gave an incomplete subscription');
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

export function createPushController({
  browser,
  server,
}: {
  browser: PushBrowser;
  server: PushServer;
}): PushController {
  const lockedOrOff = (permission: NotificationPermission): PushStatus =>
    permission === 'denied' ? 'blocked' : 'off';

  return {
    async status() {
      if (!browser.supported()) return 'unsupported';
      const manager = await browser.pushManager();
      if (!manager) return 'unsupported';
      const config = await server.pushConfig();
      if (!config.available) return 'unavailable';

      const permission = browser.permission();
      if (permission !== 'granted') return lockedOrOff(permission);
      return (await manager.getSubscription()) ? 'on' : 'off';
    },

    async enable() {
      const manager = await browser.pushManager();
      if (!manager) return 'unsupported';
      const config = await server.pushConfig();
      if (!config.available) return 'unavailable';

      const permission = await browser.requestPermission();
      if (permission !== 'granted') return lockedOrOff(permission);

      const subscription =
        (await manager.getSubscription()) ??
        (await manager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToBytes(config.publicKey),
        }));
      await server.subscribePush(toRequest(subscription));
      return 'on';
    },

    async disable() {
      const manager = await browser.pushManager();
      const subscription = await manager?.getSubscription();
      if (!subscription) return 'off';

      // The push service answers 404 or 410 for an unsubscribed endpoint, which makes the server forget it too.
      await server.unsubscribePush(subscription.endpoint).catch(() => undefined);
      await subscription.unsubscribe();
      return 'off';
    },
  };
}
