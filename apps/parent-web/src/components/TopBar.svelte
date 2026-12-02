<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { type InstallApp, type InstallOffer } from '../lib/installApp';
  import { type PushController } from '../lib/pushNotifications';
  import InstallSheet from './InstallSheet.svelte';
  import SettingsMenu from './SettingsMenu.svelte';

  let {
    ontoggle,
    expanded,
    installApp,
    push,
  }: {
    ontoggle?: () => void;
    expanded?: boolean;
    installApp?: InstallApp;
    push?: PushController | null;
  } = $props();

  let offer = $state<InstallOffer>('none');
  let sheetOpen = $state(false);

  onMount(() => {
    if (!installApp) return;
    const sync = () => (offer = installApp.offer());
    sync();
    return installApp.subscribe(sync);
  });

  function install() {
    if (offer === 'prompt') void installApp?.install();
    else sheetOpen = true;
  }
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
    {#if offer !== 'none'}
      <button class="install-btn" onclick={install} transition:fade={{ duration: 160 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" />
        </svg>
        Install app
      </button>
    {/if}
    <SettingsMenu {push} />
  </div>
</header>

<InstallSheet bind:open={sheetOpen} />

<style>
  .install-btn {
    background: var(--accent-soft);
    color: var(--accent);
    padding: 0 14px 0 12px;
  }
  @media (hover: hover) {
    .install-btn:hover:not(:disabled) {
      background: var(--accent-soft);
      color: var(--accent-hover);
    }
  }
</style>
