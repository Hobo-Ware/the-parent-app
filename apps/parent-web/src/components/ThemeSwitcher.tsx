import { DropdownMenu } from '@kobalte/core/dropdown-menu';
import { createSignal, For } from 'solid-js';
import { applyTheme, getStoredTheme, parseTheme, THEME_LABELS, THEMES } from '../lib/theme';

export default function ThemeSwitcher() {
  const [theme, setTheme] = createSignal(getStoredTheme());

  const change = (value: string) => {
    const next = parseTheme(value);
    setTheme(next);
    applyTheme(next);
  };

  return (
    <DropdownMenu placement="bottom-end" gutter={6}>
      <DropdownMenu.Trigger class="icon-btn" aria-label="Settings">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <line x1="4" y1="8" x2="20" y2="8" />
          <circle cx="9" cy="8" r="2.6" fill="var(--surface)" />
          <line x1="4" y1="16" x2="20" y2="16" />
          <circle cx="15" cy="16" r="2.6" fill="var(--surface)" />
        </svg>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="menu">
          <DropdownMenu.Group>
            <DropdownMenu.GroupLabel class="menu-label">Theme</DropdownMenu.GroupLabel>
            <DropdownMenu.RadioGroup value={theme()} onChange={change}>
              <For each={THEMES}>
                {(option) => (
                  <DropdownMenu.RadioItem class="menu-item" value={option} closeOnSelect>
                    <DropdownMenu.ItemLabel>{THEME_LABELS[option]}</DropdownMenu.ItemLabel>
                  </DropdownMenu.RadioItem>
                )}
              </For>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  );
}
