<script lang="ts">
  import ThemeSwitcher from './ThemeSwitcher.svelte';

  let { query, showSearch, onsearch, ontoggle }: {
    query: string;
    showSearch: boolean;
    onsearch: (value: string) => void;
    ontoggle: () => void;
  } = $props();
</script>

<header class="ytbar">
  <div class="ytbar-left">
    <button class="icon-btn" aria-label="Toggle menu" onclick={ontoggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">▶</span>
      <span>The Parent App</span>
    </div>
  </div>

  <div class="ytbar-center">
    {#if showSearch}
      <input
        class="ytsearch"
        type="search"
        placeholder="Search approved &amp; suggested"
        value={query}
        oninput={(e) => onsearch(e.currentTarget.value)}
      />
    {/if}
  </div>

  <div class="ytbar-right">
    <ThemeSwitcher />
  </div>
</header>
