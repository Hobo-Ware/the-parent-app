import { type PushBrowser } from './pushNotifications';

export const browserPush: PushBrowser = {
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  permission: () => Notification.permission,
  requestPermission: () => Notification.requestPermission(),
  async pushManager() {
    if (!(await navigator.serviceWorker.getRegistration())) return null;
    return (await navigator.serviceWorker.ready).pushManager;
  },
};
