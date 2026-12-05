<script lang="ts">
  let { initialCode, inviteRequired, signedIn, canUsePasskeys, notice, busy, oncreate, onrestore, onsignin, onpasskey }: {
    initialCode: string;
    inviteRequired: boolean;
    signedIn: boolean;
    canUsePasskeys: boolean;
    notice: string | null;
    busy: boolean;
    oncreate: (inviteCode: string) => void;
    onrestore: (recovery: string) => void;
    onsignin: () => void;
    onpasskey: () => void;
  } = $props();

  const startingCode = () => initialCode;
  let inviteCode = $state(startingCode());
  let recovery = $state('');

  const canCreate = $derived(!busy && (!inviteRequired || inviteCode.trim() !== ''));

  function create(event: Event) {
    event.preventDefault();
    if (canCreate) oncreate(inviteCode.trim());
  }

  function restore(event: Event) {
    event.preventDefault();
    if (recovery.trim()) onrestore(recovery.trim());
  }
</script>

<section class="setup">
  <header class="intro">
    <h1>Welcome to The Parent App</h1>
    <p class="sub">Your child sees nothing until you approve it. Pick how you want to start.</p>
  </header>

  {#if notice}<p class="notice" role="alert">{notice}</p>{/if}

  <div class="setup-card">
    {#if signedIn}
      <h2>Start a new family</h2>
      <p class="sub">
        First time here? Create your family, then pair your child's phone with a QR code. It is saved
        to your Hoboware account.
      </p>
      <form onsubmit={create}>
        {#if inviteRequired}
          <label>
            <span>Invite code</span>
            <input
              id="invite-code"
              bind:value={inviteCode}
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              placeholder="Paste the invite code you were given"
            />
          </label>
        {/if}
        <button class="primary" type="submit" disabled={!canCreate}>
          {busy ? 'Setting up your family…' : 'Create my family'}
        </button>
      </form>
    {:else}
      <h2>Sign in</h2>
      <p class="sub">
        Sign in with your Hoboware account to start a family, or to open the one you already have.
      </p>
      <button class="primary" type="button" onclick={onsignin} disabled={busy}>Sign in</button>
    {/if}
  </div>

  <p class="or" aria-hidden="true">or</p>

  <div class="setup-card">
    <h2>Join your family</h2>
    <p class="sub">
      Already set it up on another computer or phone?
      {#if signedIn && canUsePasskeys}
        Open it with your passkey, or paste the parent link or recovery code you saved there.
      {:else}
        Paste the parent link or recovery code you saved there.
      {/if}
    </p>
    {#if signedIn && canUsePasskeys}
      <button class="primary passkey" type="button" onclick={onpasskey} disabled={busy}>
        Open with my passkey
      </button>
    {/if}
    <form onsubmit={restore}>
      <label>
        <span>Parent link or recovery code</span>
        <input
          id="recovery-code"
          bind:value={recovery}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Paste it here"
        />
      </label>
      <button type="submit" disabled={busy || !recovery.trim()}>Join family</button>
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
  .intro h1 {
    margin: 0 0 6px;
    font-size: 24px;
  }
  .setup-card {
    background: var(--surface);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    padding: 24px;
  }
  h2 {
    margin: 0 0 8px;
    font-size: 18px;
  }
  .or {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .or::before,
  .or::after {
    content: '';
    flex: 1;
    border-top: var(--border-width) solid var(--line);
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
  .passkey {
    margin-bottom: 16px;
  }
</style>
