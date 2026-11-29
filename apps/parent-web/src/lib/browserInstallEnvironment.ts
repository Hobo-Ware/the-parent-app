import { type InstallEnvironment } from './installApp';

export function browserInstallEnvironment(): InstallEnvironment {
  return {
    target: window,
    isStandalone: () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    // iPadOS reports itself as a Mac, with a touch screen.
    isIos: () =>
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  };
}
