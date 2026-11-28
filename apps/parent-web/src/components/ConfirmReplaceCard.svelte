<script lang="ts">
  let { busy, onconfirm, oncancel }: {
    busy: boolean;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();
</script>

<div class="confirm" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-body">
  <h1 id="confirm-title">Switch to a different family?</h1>
  <p id="confirm-body" class="sub">
    This browser already manages another family. If you continue, this browser will manage the
    family from the link instead. The other family is not deleted, but you will need its own link or
    recovery code to manage it here again.
  </p>
  <div class="row">
    <button class="primary" disabled={busy} onclick={onconfirm}>Switch family</button>
    <button disabled={busy} onclick={oncancel}>Keep the current family</button>
  </div>
</div>

<style>
  .confirm {
    max-width: 520px;
    margin: 32px auto;
    background: var(--surface);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    padding: 24px;
  }
  h1 {
    font-size: 20px;
    margin: 0 0 8px;
  }
  .row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
</style>
