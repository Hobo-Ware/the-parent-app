<script lang="ts">
  import { encodePairingPayload } from '@the-parent-app/core/pairing';
  import { type PairResponse } from '@the-parent-app/sync-protocol/messages';

  let { pair }: { pair: () => Promise<PairResponse | null> } = $props();

  let pairing = $state<PairResponse | null>(null);
  let code = $derived(pairing ? encodePairingPayload(pairing) : '');

  async function doPair() {
    pairing = await pair();
  }
</script>

<section class="pair">
  <div class="head">
    <h2>Pair a child device</h2>
    <button onclick={doPair}>Generate pairing code</button>
  </div>

  {#if pairing}
    <p class="hint">Enter or scan this on the child device. It grants read-only access - and you can revoke it any time.</p>
    <code class="code">{code}</code>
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
  .hint {
    color: var(--ink-soft);
    font-size: 14px;
  }
  .code {
    display: block;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px;
    font-size: 12px;
    word-break: break-all;
  }
</style>
