<script lang="ts">
  let { busy, notice, oncreate, onskip }: {
    busy: boolean;
    notice: string | null;
    oncreate: () => void;
    onskip: () => void;
  } = $props();
</script>

<section class="setup">
  <div class="setup-card">
    <h1>Save to your account</h1>
    <p class="sub">
      Your Hoboware passkey lets you open your family on another computer or phone. It uses your
      fingerprint, face or screen lock, with no password to remember.
    </p>
    {#if notice}<p class="notice" role="alert">{notice}</p>{/if}
    <div class="actions">
      <button class="primary" onclick={oncreate} disabled={busy}>
        {busy ? 'Waiting for your passkey…' : 'Use my passkey'}
      </button>
      <button onclick={onskip} disabled={busy}>Not now</button>
    </div>
    <p class="hint">You can do this later from Pair device.</p>
  </div>
</section>

<style>
  .setup {
    max-width: 520px;
    margin: 32px auto;
    padding: 0 16px;
  }
  .setup-card {
    background: var(--surface);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h1 {
    margin: 0;
    font-size: 22px;
  }
  .sub,
  .hint {
    margin: 0;
  }
  .hint {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
</style>
