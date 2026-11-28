<script lang="ts">
  let { initialCode, notice, busy, oncreate, onrestore }: {
    initialCode: string;
    notice: string | null;
    busy: boolean;
    oncreate: (inviteCode: string) => void;
    onrestore: (recovery: string) => void;
  } = $props();

  const startingCode = () => initialCode;
  let inviteCode = $state(startingCode());
  let recovery = $state('');

  function create(event: Event) {
    event.preventDefault();
    if (inviteCode.trim()) oncreate(inviteCode.trim());
  }

  function restore(event: Event) {
    event.preventDefault();
    if (recovery.trim()) onrestore(recovery.trim());
  }
</script>

<section class="setup">
  <div class="setup-card">
    <h1>Create your family</h1>
    <p class="sub">
      Your child sees nothing until you approve it. Start by creating your family with the invite
      code you were given.
    </p>
    {#if notice}<p class="notice" role="alert">{notice}</p>{/if}
    <form onsubmit={create}>
      <label>
        <span>Family invite code</span>
        <input
          bind:value={inviteCode}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Paste your invite code"
        />
      </label>
      <button class="primary" type="submit" disabled={busy || !inviteCode.trim()}>
        {busy ? 'Creating…' : 'Create family'}
      </button>
    </form>
  </div>

  <div class="setup-card">
    <h2>Already have a family?</h2>
    <p class="sub">
      Open the parent link from your other device, or paste a parent link or recovery code here.
    </p>
    <form onsubmit={restore}>
      <label>
        <span>Parent link or recovery code</span>
        <input
          bind:value={recovery}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Paste it here"
        />
      </label>
      <button type="submit" disabled={busy || !recovery.trim()}>Use this family</button>
    </form>
  </div>
</section>

<style>
  .setup {
    max-width: 520px;
    margin: 32px auto;
    padding: 0 16px;
    display: flex;
    flex-direction: column;
    gap: var(--gap);
  }
  .setup-card {
    background: var(--surface);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    padding: 24px;
  }
  h1,
  h2 {
    margin: 0 0 8px;
  }
  h1 {
    font-size: 22px;
  }
  h2 {
    font-size: 17px;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  label span {
    font-size: 12px;
    color: var(--ink-soft);
  }
  button {
    align-self: flex-start;
  }
</style>
