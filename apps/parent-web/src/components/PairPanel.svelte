<script lang="ts">
  import QRCode from 'qrcode';
  import { encodePairingPayload, type PairingPayload } from '@the-parent-app/core/pairing';
  import { fadeIn } from '../lib/fadeIn';

  let { pair }: { pair: () => Promise<PairingPayload | null> } = $props();

  let qrDataUrl = $state<string>('');
  let code = $state<string>('');
  let copied = $state(false);
  let generating = $state(false);

  async function doPair() {
    generating = true;
    try {
      const pairing = await pair();
      if (!pairing) return;
      code = encodePairingPayload(pairing);
      copied = false;
      qrDataUrl = await QRCode.toDataURL(code, { margin: 4, width: 600, errorCorrectionLevel: 'M' });
    } finally {
      generating = false;
    }
  }

  async function copyCode() {
    await navigator.clipboard.writeText(code);
    copied = true;
  }
</script>

<section class="pair">
  <div class="qr-box">
    {#if qrDataUrl}
      {#key qrDataUrl}
        <img use:fadeIn class="qr" src={qrDataUrl} alt="Pairing QR code" width="264" height="264" />
      {/key}
    {:else}
      <svg class="qr-ghost" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" />
      </svg>
    {/if}
  </div>
  <div class="pair-side">
    <p class="lead">Show this code to your child's phone</p>
    <p class="hint">
      Open the kids app on the phone and scan the code. It gives the phone read-only access, and you
      can remove it at any time.
    </p>
    <div class="row">
      <button class="primary" onclick={doPair} disabled={generating} aria-busy={generating}>
        {qrDataUrl ? 'New code' : 'Show QR code'}
      </button>
      <button onclick={copyCode} disabled={!code}>{copied ? 'Copied' : 'Copy code'}</button>
    </div>
  </div>
</section>

<style>
  .pair {
    display: flex;
    align-items: center;
    gap: 24px;
    flex-wrap: wrap;
  }
  .qr-box {
    flex: none;
    width: min(264px, 100%);
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    border-radius: var(--radius-lg);
    background: var(--surface-2);
    color: var(--ink-faint);
    overflow: hidden;
  }
  .qr {
    width: 100%;
    height: 100%;
    display: block;
    /* QR needs a light quiet zone to scan reliably, in every theme. */
    background: #ffffff;
  }
  .pair-side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 360px;
  }
  .lead {
    margin: 0;
    font-size: 16px;
    font-weight: 500;
  }
  .hint {
    color: var(--ink-soft);
    margin: 0;
  }
  .row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 8px;
  }
  .row button:first-child {
    min-width: 132px;
  }
</style>
