<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import { type PushController, type PushStatus } from '../lib/pushNotifications';
  import { applyTheme, getStoredTheme, parseTheme, THEME_LABELS, THEMES } from '../lib/theme';

  let { push }: { push?: PushController | null } = $props();

  let theme = $state(getStoredTheme());
  let pushStatus = $state<PushStatus>('unsupported');
  let pushBusy = $state(false);
  let pushError = $state<string | null>(null);

  $effect(() => {
    if (!push) {
      pushStatus = 'unsupported';
      return;
    }
    let current = true;
    push
      .status()
      .then((status) => current && (pushStatus = status))
      .catch(() => current && (pushStatus = 'unavailable'));
    return () => (current = false);
  });

  let showPush = $derived(pushStatus === 'on' || pushStatus === 'off' || pushStatus === 'blocked');

  function change(value: string) {
    theme = parseTheme(value);
    applyTheme(theme);
  }

  async function togglePush(next: boolean) {
    if (!push || pushBusy) return;
    pushBusy = true;
    pushError = null;
    try {
      pushStatus = next ? await push.enable() : await push.disable();
    } catch {
      pushError = 'Could not change notifications. Try again.';
      pushStatus = await push.status().catch(() => pushStatus);
    } finally {
      pushBusy = false;
    }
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

      {#if showPush}
        <DropdownMenu.Separator class="menu-sep" />
        <DropdownMenu.CheckboxItem
          class="menu-item switch-item"
          checked={pushStatus === 'on'}
          disabled={pushBusy || pushStatus === 'blocked'}
          closeOnSelect={false}
          onCheckedChange={togglePush}
        >
          {#snippet children({ checked })}
            <span class="switch-label">Notify me about new requests</span>
            <span class="switch" class:on={checked} aria-hidden="true"></span>
          {/snippet}
        </DropdownMenu.CheckboxItem>
        <p class="menu-help" role={pushError ? 'alert' : undefined}>
          {#if pushError}
            {pushError}
          {:else if pushStatus === 'blocked'}
            Notifications are blocked for this site. Allow them in your browser settings to turn this on.
          {:else}
            Sent through your browser's push service (Google, Apple or Mozilla). It relays an encrypted message and cannot read it.
          {/if}
        </p>
      {/if}
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>

