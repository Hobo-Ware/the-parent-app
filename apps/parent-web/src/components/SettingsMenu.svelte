<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import { applyTheme, getStoredTheme, parseTheme, THEME_LABELS, THEMES } from '../lib/theme';

  let theme = $state(getStoredTheme());

  function change(value: string) {
    theme = parseTheme(value);
    applyTheme(theme);
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger class="icon-btn" aria-label="Settings">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <line x1="4" y1="8" x2="20" y2="8" />
      <circle cx="9" cy="8" r="2.6" fill="var(--surface)" />
      <line x1="4" y1="16" x2="20" y2="16" />
      <circle cx="15" cy="16" r="2.6" fill="var(--surface)" />
    </svg>
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <DropdownMenu.Content class="menu" align="end" sideOffset={6}>
      <div class="menu-label">Theme</div>
      <DropdownMenu.RadioGroup value={theme} onValueChange={change}>
        {#each THEMES as option (option)}
          <DropdownMenu.RadioItem class="menu-item" value={option}>
            {THEME_LABELS[option]}
          </DropdownMenu.RadioItem>
        {/each}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
