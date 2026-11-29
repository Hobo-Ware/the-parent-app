import { describe, expect, test } from 'bun:test';
import { createInstallApp, type InstallPromptEvent } from './installApp';

function setup({ standalone = false, ios = false } = {}) {
  const target = new EventTarget();
  const app = createInstallApp({ target, isStandalone: () => standalone, isIos: () => ios });
  const prompts: number[] = [];
  const promptEvent = () => {
    const event = new Event('beforeinstallprompt', { cancelable: true }) as InstallPromptEvent;
    event.prompt = async () => void prompts.push(1);
    return event;
  };
  return { target, app, prompts, promptEvent };
}

describe('parent-web: install app offer', () => {
  test('should offer nothing until the browser says the app can be installed', () => {
    expect(setup().app.offer()).toBe('none');
  });

  test('should offer the install prompt once the browser fires it, and keep the page from a mini-infobar', () => {
    const { target, app, promptEvent } = setup();
    const event = promptEvent();
    target.dispatchEvent(event);
    expect(app.offer()).toBe('prompt');
    expect(event.defaultPrevented).toBe(true);
  });

  test('should open the browser prompt once, then stop offering', async () => {
    const { target, app, prompts, promptEvent } = setup();
    target.dispatchEvent(promptEvent());
    await app.install();
    await app.install();
    expect(prompts).toHaveLength(1);
    expect(app.offer()).toBe('none');
  });

  test('should hide the offer once installed or when already running as the installed app', () => {
    const { target, app, promptEvent } = setup();
    target.dispatchEvent(promptEvent());
    target.dispatchEvent(new Event('appinstalled'));
    expect(app.offer()).toBe('none');

    const standalone = setup({ standalone: true, ios: true });
    standalone.target.dispatchEvent(standalone.promptEvent());
    expect(standalone.app.offer()).toBe('none');
  });

  test('should show the Add to Home Screen steps on iOS, where there is no prompt', () => {
    expect(setup({ ios: true }).app.offer()).toBe('ios-steps');
  });

  test('should tell listeners when the offer changes, until they unsubscribe', () => {
    const { target, app, promptEvent } = setup();
    let calls = 0;
    const stop = app.subscribe(() => void (calls += 1));
    target.dispatchEvent(promptEvent());
    stop();
    target.dispatchEvent(new Event('appinstalled'));
    expect(calls).toBe(1);
  });
});
