/**
 * Runs a state change inside a view transition, so named cards and rows glide
 * to their new place and removed ones shrink out. Browsers without view
 * transitions, or with reduced motion, get the change at once.
 */
export function withViewTransition(update: () => void): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof document.startViewTransition !== 'function') {
    update();
    return;
  }
  document.startViewTransition(update);
}

export const transitionName = (prefix: string, id: string): string =>
  `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
