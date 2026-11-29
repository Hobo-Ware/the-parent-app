<script lang="ts">
  import { Dialog } from 'bits-ui';

  let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="sheet-scrim" />
    <Dialog.Content class="sheet">
      <Dialog.Title class="sheet-title">Add to Home Screen</Dialog.Title>
      <Dialog.Description class="sub">
        Open The Parent App like any other app, and get request notifications.
      </Dialog.Description>
      <ol class="sheet-steps">
        <li>
          Tap the Share button
          <svg class="sheet-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 15V4M8 8l4-4 4 4M6 11H5.5A1.5 1.5 0 0 0 4 12.5v6A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H18" />
          </svg>
          in Safari's toolbar.
        </li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
        <li>Tap <strong>Add</strong>, then open The Parent App from your Home Screen.</li>
      </ol>
      <Dialog.Close class="primary sheet-done">Got it</Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
