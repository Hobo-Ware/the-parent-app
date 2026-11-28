<script lang="ts">
  import { type View } from '../lib/views';

  let { view, collapsed, showDiscover, pendingCount, allowedCount, onnavigate }: {
    view: View;
    collapsed: boolean;
    showDiscover: boolean;
    pendingCount: number;
    allowedCount: number;
    onnavigate: (view: View) => void;
  } = $props();

  const ALL_ITEMS: ReadonlyArray<{ id: View; label: string; short: string; icon: string }> = [
    { id: 'requests', label: 'Requests', short: 'Requests', icon: 'M4 4h16v12H8l-4 4zM8 9h8M8 12h5' },
    { id: 'discover', label: 'Discover', short: 'Discover', icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
    { id: 'allowed', label: 'Allowed', short: 'Allowed', icon: 'M20 6L9 17l-5-5' },
    { id: 'pair', label: 'Pair device', short: 'Pair', icon: 'M7 2h10v20H7zM11 18h2' },
  ];

  let items = $derived(ALL_ITEMS.filter((item) => showDiscover || item.id !== 'discover'));
  const countFor = (id: View) =>
    id === 'requests' ? pendingCount : id === 'allowed' ? allowedCount : 0;
</script>

<nav class="ytside" class:collapsed aria-label="Sections">
  {#each items as item (item.id)}
    <button
      class="ytnav"
      class:active={view === item.id}
      aria-current={view === item.id ? 'page' : undefined}
      onclick={() => onnavigate(item.id)}
    >
      <span class="ytnav-iconwrap">
        <svg class="ytnav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d={item.icon} />
        </svg>
        {#if item.id === 'requests' && pendingCount > 0}
          <span class="ytnav-dot" aria-hidden="true">{pendingCount}</span>
        {/if}
      </span>
      <span class="ytnav-label">{collapsed ? item.short : item.label}</span>
      {#if countFor(item.id) > 0}
        <span class="ytnav-count" class:pending={item.id === 'requests'}>
          {countFor(item.id)}<span class="visually-hidden">{item.id === 'requests' ? ' waiting' : ' allowed'}</span>
        </span>
      {/if}
    </button>
  {/each}
</nav>
