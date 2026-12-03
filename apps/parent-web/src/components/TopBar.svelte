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
      <svg class="brand-mark" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path class="brand-shield" d="M12 2.3c2.3 1 4.7 1.6 7.3 1.8.3.3.5.7.5 1.1v5.8c0 4.7-3.3 7.9-7.8 9.7-4.5-1.8-7.8-5-7.8-9.7V5.2c0-.4.2-.8.5-1.1 2.6-.2 5-.8 7.3-1.8z" />
        <path class="brand-heart" d="M12 16.4s-4.3-2.7-4.3-5.6c0-1.3 1-2.4 2.3-2.4.8 0 1.5.4 2 1 .5-.6 1.2-1 2-1 1.3 0 2.3 1.1 2.3 2.4 0 2.9-4.3 5.6-4.3 5.6z" />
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
