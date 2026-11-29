/**
 * Theme selection. Applies a `data-theme` on the document root and persists the
 * choice. `system` follows the OS; light / dark / contrast are explicit. The
 * actual token values live in styles/theme.css. See .agents/rules/ui.md.
 */
export type Theme = 'system' | 'light' | 'dark' | 'contrast';

export const THEMES: readonly Theme[] = ['system', 'light', 'dark', 'contrast'];

export const THEME_LABELS: Record<Theme, string> = {
  system: 'Auto',
  light: 'Light',
  dark: 'Dark',
  contrast: 'Contrast',
};

const STORAGE_KEY = 'tpa-theme';

export function parseTheme(value: string | null): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : 'system';
}

export function getStoredTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function syncThemeColor(): void {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (!color) return;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => (meta.content = color));
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  syncThemeColor();
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // storage unavailable (private mode); the data-theme attribute still applies
  }
}
