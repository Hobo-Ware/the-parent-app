<script lang="ts">
  import { type View } from '../lib/views';

  let { view, collapsed, allowedCount, onnavigate }: {
    view: View;
    collapsed: boolean;
    allowedCount: number;
    onnavigate: (view: View) => void;
  } = $props();

  const items: ReadonlyArray<{ id: View; label: string; short: string; icon: string }> = [
    { id: 'discover', label: 'Discover', short: 'Discover', icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
    { id: 'allowed', label: 'Allowed', short: 'Allowed', icon: 'M20 6L9 17l-5-5' },
    { id: 'pair', label: 'Pair device', short: 'Pair', icon: 'M7 2h10v20H7zM11 18h2' },
  ];
</script>

<nav class="ytside" class:collapsed aria-label="Sections">
  {#each items as item (item.id)}
    <button class="ytnav" class:active={view === item.id} onclick={() => onnavigate(item.id)}>
      <svg class="ytnav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d={item.icon} />
      </svg>
      <span class="ytnav-label">{collapsed ? item.short : item.label}</span>
      {#if item.id === 'allowed' && allowedCount > 0}
        <span class="ytnav-count">{allowedCount}</span>
      {/if}
    </button>
  {/each}
</nav>
