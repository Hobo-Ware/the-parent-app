<script lang="ts">
  import ThemeSwitcher from './ThemeSwitcher.svelte';

  let { ontoggle, expanded }: { ontoggle?: () => void; expanded?: boolean } = $props();
</script>

<header class="ytbar">
  <div class="ytbar-left">
    {#if ontoggle}
      <button class="icon-btn" aria-label="Menu" aria-expanded={expanded} onclick={ontoggle}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21 6H3V5h18v1zm0 5H3v1h18v-1zm0 6H3v1h18v-1z" />
        </svg>
      </button>
    {/if}
    <div class="brand">
      <svg class="brand-mark" width="29" height="20" viewBox="0 0 29 20" aria-hidden="true">
        <rect width="29" height="20" rx="5.5" />
        <path d="M11.5 14.3V5.7l7.4 4.3z" />
      </svg>
      <span>The Parent App</span>
    </div>
  </div>

  <div class="ytbar-right">
    <ThemeSwitcher />
  </div>
</header>
