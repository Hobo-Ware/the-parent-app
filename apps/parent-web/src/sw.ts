import { requestNotification } from './lib/requestNotification';
import { WORKER_MESSAGE, workerMessage } from './lib/workerMessage';

declare const __PRECACHE_URLS__: readonly string[];
declare const __CACHE_VERSION__: string;

interface WaitableEvent extends Event {
  waitUntil(work: Promise<unknown>): void;
}

interface FetchEventLike extends WaitableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}

interface PushEventLike extends WaitableEvent {
  readonly data: { json(): unknown } | null;
}

interface NotificationEventLike extends WaitableEvent {
  readonly notification: { close(): void };
}

interface WindowClientLike {
  readonly url: string;
  focus(): Promise<unknown>;
  postMessage(message: unknown): void;
}

interface WorkerScope {
  readonly location: Location;
  readonly registration: {
    showNotification(
      title: string,
      options: { body: string; tag: string; icon: string; badge: string },
    ): Promise<void>;
  };
  readonly clients: {
    matchAll(options: {
      type: 'window';
      includeUncontrolled: true;
    }): Promise<readonly WindowClientLike[]>;
    openWindow(url: string): Promise<unknown>;
  };
  addEventListener(type: 'install' | 'activate', listener: (event: WaitableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEventLike) => void): void;
  addEventListener(type: 'push', listener: (event: PushEventLike) => void): void;
  addEventListener(type: 'notificationclick', listener: (event: NotificationEventLike) => void): void;
}

const worker = self as unknown as WorkerScope;
const CACHE_PREFIX = 'app-shell-';
const CACHE_NAME = `${CACHE_PREFIX}${__CACHE_VERSION__}`;
const APP_BASE = new URL('./', worker.location.href).pathname;
const SHELL_URL = `${APP_BASE}index.html`;
const ICON_URL = `${APP_BASE}icons/icon-192.png`;
const BADGE_URL = `${APP_BASE}icons/badge-96.png`;
const precached = new Set(__PRECACHE_URLS__);

// A new worker waits for the next load instead of calling skipWaiting, so a page
// in the middle of an action never has its assets swapped underneath it.
worker.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(__PRECACHE_URLS__.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

// Only the built shell is ever answered from the cache. API calls and every
// other request go straight to the network.
worker.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== worker.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(SHELL_URL)) ?? Response.error()),
    );
    return;
  }
  if (precached.has(url.pathname)) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
  }
});

function readPush(event: PushEventLike): unknown {
  try {
    return event.data?.json() ?? null;
  } catch {
    return null;
  }
}

worker.addEventListener('push', (event) => {
  const notification = requestNotification(readPush(event));
  event.waitUntil(
    Promise.all([
      worker.registration.showNotification(notification.title, {
        body: notification.body,
        tag: notification.tag,
        icon: ICON_URL,
        badge: BADGE_URL,
      }),
      worker.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((windows) =>
          windows.forEach((client) => client.postMessage(workerMessage(WORKER_MESSAGE.newRequest))),
        ),
    ]),
  );
});

worker.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    worker.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((client) => new URL(client.url).origin === worker.location.origin);
      if (!open) return worker.clients.openWindow(APP_BASE);
      await open.focus();
      open.postMessage(workerMessage(WORKER_MESSAGE.showRequests));
    }),
  );
});
