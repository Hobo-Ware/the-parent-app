export type InstallOffer = 'none' | 'prompt' | 'ios-steps';

/** Chrome's install prompt event; it is not in the DOM typings. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface InstallEnvironment {
  readonly target: EventTarget;
  isStandalone(): boolean;
  isIos(): boolean;
}

export interface InstallApp {
  offer(): InstallOffer;
  subscribe(listener: () => void): () => void;
  /** Opens the browser's install dialog. Only does anything while the offer is `prompt`. */
  install(): Promise<void>;
}

export function createInstallApp({ target, isStandalone, isIos }: InstallEnvironment): InstallApp {
  let deferred: InstallPromptEvent | null = null;
  let installed = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  target.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });

  return {
    offer() {
      if (installed || isStandalone()) return 'none';
      if (deferred) return 'prompt';
      return isIos() ? 'ios-steps' : 'none';
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async install() {
      const event = deferred;
      if (!event) return;
      deferred = null;
      notify();
      await event.prompt();
    },
  };
}
