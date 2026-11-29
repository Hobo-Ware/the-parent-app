<script lang="ts">
  import QRCode from 'qrcode';
  import { slide } from 'svelte/transition';
  import { encodeParentLink, type ParentLink } from '@the-parent-app/core/parentLink';
  import { parentLinkUrl } from '../lib/parentFragment';

  let {
    parentLink,
    canUsePasskeys,
    onaddpasskey,
  }: {
    parentLink: () => Promise<ParentLink>;
    canUsePasskeys: boolean;
    onaddpasskey: () => Promise<string>;
  } = $props();

  let passkeyBusy = $state(false);
  let passkeyNote = $state('');

  async function addPasskey() {
    passkeyBusy = true;
    passkeyNote = await onaddpasskey();
    passkeyBusy = false;
  }

  let code = $state('');
  let linkUrl = $state('');
  let qrDataUrl = $state('');
  let shown = $state<'none' | 'link' | 'recovery'>('none');
  let copied = $state<'none' | 'link' | 'code'>('none');

  async function ensureCode() {
    if (code) return;
    code = encodeParentLink(await parentLink());
    linkUrl = parentLinkUrl(location.origin, code);
    qrDataUrl = await QRCode.toDataURL(linkUrl, { margin: 4, width: 600, errorCorrectionLevel: 'L' });
  }

  async function show(which: 'link' | 'recovery') {
    await ensureCode();
    copied = 'none';
    shown = shown === which ? 'none' : which;
  }

  async function copy(which: 'link' | 'code') {
    await navigator.clipboard.writeText(which === 'link' ? linkUrl : code);
    copied = which;
  }
</script>

<section class="plink">
  <h2>Other parent devices</h2>
  <p class="hint">
    Manage this family from your phone or another browser, or keep a recovery code in case this
    browser is cleared.
  </p>
  <div class="plink-actions">
    {#if canUsePasskeys}
      <button onclick={addPasskey} disabled={passkeyBusy}>
        {passkeyBusy ? 'Waiting for your passkey…' : 'Add a passkey'}
      </button>
    {/if}
    <button onclick={() => show('link')}>Link another parent device</button>
    <button onclick={() => show('recovery')}>Save recovery code</button>
  </div>

  {#if passkeyNote}
    <p class="hint" role="status" transition:slide={{ duration: 180 }}>{passkeyNote}</p>
  {/if}

  {#if shown !== 'none'}
    <p class="warning" role="note" transition:slide={{ duration: 180 }}>
      Anyone with this {shown === 'link' ? 'link' : 'code'} can change what your child is allowed to
      watch. Only share it with another parent, and never post it anywhere.
    </p>
  {/if}

  {#if shown === 'link'}
    <div class="qr-wrap" transition:slide={{ duration: 180 }}>
      <img class="qr" src={qrDataUrl} alt="Parent link QR code" width="300" height="300" />
      <div class="qr-side">
        <p class="hint">Scan this with the other parent's phone camera, or copy the link and open it there.</p>
        <button onclick={() => copy('link')}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
      </div>
    </div>
  {:else if shown === 'recovery'}
    <div class="recovery" transition:slide={{ duration: 180 }}>
      <label class="hint" for="recovery-code">
        Keep this somewhere safe, like a password manager. Paste it on the start screen to get this
        family back.
      </label>
      <textarea id="recovery-code" readonly rows="4" value={code}></textarea>
      <button onclick={() => copy('code')}>{copied === 'code' ? 'Copied' : 'Copy recovery code'}</button>
    </div>
  {/if}
</section>

<style>
  .plink {
    border-top: var(--border-width) solid var(--line);
    padding-top: 20px;
    margin-top: 28px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h2 {
    font-size: 16px;
    margin: 0;
  }
  .hint {
    color: var(--ink-soft);
    font-size: 14px;
    margin: 0;
  }
  .plink-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .warning {
    margin: 0;
    background: var(--danger-soft);
    color: var(--danger);
    border: var(--border-width) solid var(--danger);
    border-radius: var(--radius-sm);
    padding: 10px 14px;
    font-size: 14px;
  }
  .qr-wrap {
    display: flex;
    align-items: center;
    gap: 20px;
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
  .qr-side button,
  .recovery button {
    align-self: flex-start;
  }
  .recovery {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 560px;
  }
  textarea {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink);
    background: var(--surface-2);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-sm);
    padding: 10px 12px;
    word-break: break-all;
    resize: vertical;
  }
</style>
