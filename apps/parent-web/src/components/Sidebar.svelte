<script lang="ts">
  import { type View } from '../lib/views';

  let { view, collapsed, pendingCount, allowedCount, onnavigate }: {
    view: View;
    collapsed: boolean;
    pendingCount: number;
    allowedCount: number;
    onnavigate: (view: View) => void;
  } = $props();

  const ITEMS: ReadonlyArray<{ id: View; label: string; short: string; icon: string; filled: string }> = [
    {
      id: 'requests',
      label: 'Requests',
      short: 'Requests',
      icon: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 14h4.5l1.5 2.5h4l1.5-2.5H20',
      filled: 'M5.5 4h13A1.5 1.5 0 0 1 20 5.5V13h-5l-1.5 2.5h-3L9 13H4V5.5A1.5 1.5 0 0 1 5.5 4zM4 14.5h4.2l1.5 2.5h4.6l1.5-2.5H20v4a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z',
    },
    {
      id: 'allowed',
      label: 'Allowed',
      short: 'Allowed',
      icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.2l2.7 2.7L16.2 9.4',
      filled: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm4.6 6.8-1.1-1.1-4.8 4.8-2.2-2.2-1.1 1.1 3.3 3.3z',
    },
    {
      id: 'packages',
      label: 'Packages',
      short: 'Packages',
      icon: 'M5 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM14 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 13h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM16.5 13v7M13 16.5h7',
      filled: 'M5 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm9 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 13h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zm10.7 0h1.6v2.7H20v1.6h-2.7V20h-1.6v-2.7H13v-1.6h2.7z',
    },
    {
      id: 'pair',
      label: 'Pair device',
      short: 'Pair',
      icon: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM10.5 18h3',
      filled: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zm2.5 14.3v1.4h3v-1.4z',
    },
  ];

  const countFor = (id: View) =>
    id === 'requests' ? pendingCount : id === 'allowed' ? allowedCount : 0;
</script>

<nav class="ytside" class:collapsed aria-label="Sections">
  {#each ITEMS as item (item.id)}
    {@const active = view === item.id}
    <button
      class="ytnav"
      class:active
      aria-current={active ? 'page' : undefined}
      onclick={() => onnavigate(item.id)}
    >
      <span class="ytnav-iconwrap">
        <svg class="ytnav-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          {#if active}
            <path d={item.filled} fill="currentColor" fill-rule="evenodd" />
          {:else}
            <path d={item.icon} fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          {/if}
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
