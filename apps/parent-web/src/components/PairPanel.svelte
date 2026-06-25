<script lang="ts">
  import QRCode from 'qrcode';
  import { encodePairingPayload } from '@the-parent-app/core/pairing';
  import { type PairResponse } from '@the-parent-app/sync-protocol/messages';

  let { pair }: { pair: () => Promise<PairResponse | null> } = $props();

  let qrDataUrl = $state<string>('');
  let generating = $state(false);

  async function doPair() {
    generating = true;
    try {
      const pairing = await pair();
      if (!pairing) return;
      qrDataUrl = await QRCode.toDataURL(encodePairingPayload(pairing), {
        margin: 1,
        width: 240,
        errorCorrectionLevel: 'M',
      });
    } finally {
      generating = false;
    }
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
      <img class="qr" src={qrDataUrl} alt="Pairing QR code" width="220" height="220" />
      <p class="hint">Scan this with the child device to pair it. It grants read-only access, and you can revoke it any time.</p>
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
    width: 220px;
    height: 220px;
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-md);
    /* QR needs a light quiet zone to scan reliably, in every theme. */
    background: #ffffff;
    padding: 10px;
  }
  .hint {
    color: var(--ink-soft);
    font-size: 14px;
    max-width: 280px;
    margin: 0;
  }
</style>
