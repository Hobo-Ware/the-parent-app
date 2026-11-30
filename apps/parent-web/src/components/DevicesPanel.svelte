<script lang="ts" module>
  import { type PairedDevice } from '@the-parent-app/sync-protocol/messages';

  export type DevicesState =
    | { readonly kind: 'loading' }
    | { readonly kind: 'failed' }
    | { readonly kind: 'ready'; readonly devices: readonly PairedDevice[] };
</script>

<script lang="ts">
  import { activeLabel, pairedLabel, utcDay } from '../lib/deviceDays';

  let {
    list,
    nowMs,
    ondisconnect,
  }: { list: DevicesState; nowMs: number; ondisconnect: (id: string) => Promise<boolean> } = $props();

  let confirming = $state<string | null>(null);
  let busy = $state<string | null>(null);
  let failed = $state<string | null>(null);
  let today = $derived(utcDay(nowMs));

  async function disconnect(id: string) {
    busy = id;
    failed = null;
    const ok = await ondisconnect(id);
    busy = null;
    confirming = null;
    if (!ok) failed = id;
  }
</script>

<section class="devices" aria-labelledby="devices-title" aria-busy={list.kind === 'loading'}>
  <h2 id="devices-title">Connected phones</h2>
  <p class="hint">A phone shows up here after it syncs for the first time. Disconnecting it removes all its videos.</p>

  <div class="devices-body">
    {#if list.kind === 'loading'}
      <div class="device" aria-hidden="true">
        <span class="avatar skel"></span>
        <span class="device-text"><span class="skel skel-line device-skel"></span></span>
      </div>
    {:else if list.kind === 'failed'}
      <p class="devices-empty">Couldn't load phones. Open this page again to retry.</p>
    {:else if list.devices.length === 0}
      <p class="devices-empty">No phones yet. Show the code above on your child's phone to connect one.</p>
    {:else}
      <ul class="device-list">
        {#each list.devices as device (device.id)}
          {@const name = device.name ?? 'Phone'}
          <li class="device">
            <span class="avatar" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                <path d="M10.5 18.5h3" />
              </svg>
            </span>
            {#if confirming === device.id}
              <span class="device-text">
                <span class="device-name">Disconnect {name}?</span>
                <span class="device-meta">It loses all its videos.</span>
              </span>
              <span class="device-actions">
                <button class="ghost" onclick={() => (confirming = null)} disabled={busy === device.id}>Cancel</button>
                <button class="danger" onclick={() => disconnect(device.id)} disabled={busy === device.id} aria-busy={busy === device.id}>
                  Disconnect
                </button>
              </span>
            {:else}
              <span class="device-text">
                <span class="device-name">{name}</span>
                <span class="device-meta">
                  {failed === device.id ? "Couldn't disconnect. Try again." : `${pairedLabel(device.pairedDay, today)} · ${activeLabel(device.lastSeenDay, today)}`}
                </span>
              </span>
              <span class="device-actions">
                <button class="ghost danger" onclick={() => (confirming = device.id)}>Disconnect</button>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<style>
  .devices {
    border-top: var(--border-width) solid var(--line);
    padding-top: 24px;
    margin-top: 40px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h2 {
    margin: 0;
    font-size: 20px;
    line-height: 28px;
    font-weight: 500;
  }
  .hint {
    margin: 0;
    color: var(--ink-soft);
    font-size: 14px;
  }
  .devices-body {
    min-height: 64px;
  }
  .device-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .device {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 64px;
  }
  .device + .device {
    border-top: var(--border-width) solid var(--line);
  }
  .device .avatar {
    flex: none;
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
  }
  .device-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .device-name {
    font-size: 15px;
    line-height: 20px;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .device-meta {
    font-size: 13px;
    line-height: 18px;
    color: var(--ink-soft);
  }
  .device-skel {
    width: 50%;
  }
  .device-actions {
    flex: none;
    display: flex;
    gap: 8px;
  }
  .devices-empty {
    margin: 0;
    padding: 20px 0;
    font-size: 14px;
    color: var(--ink-soft);
  }
</style>
