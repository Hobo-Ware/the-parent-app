<script lang="ts">
  import QRCode from 'qrcode';
  import { encodePairingPayload, type PairingPayload } from '@the-parent-app/core/pairing';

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
  <div class="head">
    <h2>Pair a child device</h2>
    <button onclick={doPair} disabled={generating}>
      {generating ? 'Generating…' : qrDataUrl ? 'New code' : 'Generate QR code'}
    </button>
  </div>

  {#if qrDataUrl}
    <div class="qr-wrap">
      <img class="qr" src={qrDataUrl} alt="Pairing QR code" width="300" height="300" />
      <div class="qr-side">
        <p class="hint">Scan this with the child device to pair it. It grants read-only access, and you can revoke it any time.</p>
        <button class="copy" onclick={copyCode}>{copied ? 'Copied' : 'Copy code'}</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .pair {
    border-top: 1px solid var(--line);
    padding-top: 20px;
    margin-top: 28px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  h2 {
    font-size: 16px;
    margin: 0;
  }
  .qr-wrap {
    display: flex;
    align-items: center;
    gap: 20px;
    margin-top: 16px;
    flex-wrap: wrap;
  }
  .qr {
    width: min(300px, 100%);
    height: auto;
    aspect-ratio: 1;
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-md);
    /* QR needs a light quiet zone to scan reliably, in every theme. */
    background: #ffffff;
    padding: 12px;
  }
  .qr-side {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-width: 280px;
  }
  .hint {
    color: var(--ink-soft);
    font-size: 14px;
    margin: 0;
  }
  .copy {
    align-self: flex-start;
  }
</style>
