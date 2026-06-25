<script lang="ts">
  import { applyTheme, getStoredTheme, THEME_LABELS, THEMES, type Theme } from '../lib/theme';

  let theme = $state<Theme>(getStoredTheme());

  function select(next: Theme) {
    theme = next;
    applyTheme(next);
  }
</script>

<div class="theme-switch" role="group" aria-label="Theme">
  {#each THEMES as option (option)}
    <button class="theme-opt" aria-pressed={theme === option} onclick={() => select(option)}>
      {THEME_LABELS[option]}
    </button>
  {/each}
</div>
