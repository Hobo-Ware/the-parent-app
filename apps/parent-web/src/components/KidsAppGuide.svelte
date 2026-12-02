<script lang="ts">
  import QRCode from 'qrcode';
  import { onMount } from 'svelte';
  import { slide } from 'svelte/transition';
  import { kidsAppHelpPrompt } from '../lib/kidsAppHelpPrompt';

  let { apkUrl }: { apkUrl?: string } = $props();

  let apkQr = $state('');
  let copiedLink = $state(false);
  let phoneModel = $state('');
  let copiedPrompt = $state(false);
  let prompt = $derived(kidsAppHelpPrompt(phoneModel));

  onMount(() => {
    if (!apkUrl) return;
    void QRCode.toDataURL(apkUrl, { margin: 4, width: 400, errorCorrectionLevel: 'L' }).then(
      (url) => (apkQr = url),
    );
  });

  async function copyLink() {
    if (!apkUrl) return;
    await navigator.clipboard.writeText(apkUrl);
    copiedLink = true;
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(prompt);
    copiedPrompt = true;
  }
</script>

<section class="guide" aria-labelledby="guide-title">
  <h2 id="guide-title">Put the kids app on the phone</h2>
  <p class="hint">
    The kids app is for Android phones and tablets. It's not in the Play Store, so you install it
    yourself. It takes about five minutes.
  </p>

  <ol class="steps">
    <li>
      <span class="step-title">Get the app file on your child's phone</span>
      {#if apkUrl}
        <div class="download">
          {#if apkQr}
            <img class="qr" src={apkQr} alt="QR code for the kids app download" width="160" height="160" />
          {/if}
          <div class="download-side">
            <p class="hint">Scan this with your child's phone camera to download the app, or open the link there.</p>
            <div class="row">
              <a class="button primary" href={apkUrl} download>Download</a>
              <button onclick={copyLink}>{copiedLink ? 'Copied' : 'Copy link'}</button>
            </div>
          </div>
        </div>
      {:else}
        <p class="hint">
          Ask whoever set up your family's server for the kids app file (it ends in <code>.apk</code>).
          Send it to the phone with a cable, a cloud drive or a chat with yourself.
        </p>
      {/if}
    </li>
    <li>
      <span class="step-title">Open the file and install it</span>
      <p class="hint">
        Android asks to allow installs from this app once. Tap <strong>Settings</strong>, turn on
        <strong>Allow from this source</strong>, go back and tap <strong>Install</strong>. If Play
        Protect warns you, tap <strong>More details</strong>, then <strong>Install anyway</strong>.
      </p>
    </li>
    <li>
      <span class="step-title">Connect it to your family</span>
      <p class="hint">
        Open <strong>Kids</strong>, tap <strong>Scan the code</strong> and point it at the QR code below.
      </p>
    </li>
  </ol>

  <details class="ai-help">
    <summary>Stuck? Ask an AI to walk you through it</summary>
    <div class="ai-body">
      <p class="hint">
        Every phone brand names its settings a little differently. An AI assistant can give you the
        exact steps for your phone.
      </p>
      <ol class="ai-steps">
        <li>Type your child's phone model below. You'll find it in <strong>Settings</strong> &gt; <strong>About phone</strong>.</li>
        <li>Copy the prompt and paste it into ChatGPT, Claude, Gemini or Copilot.</li>
        <li>Follow along one step at a time, and tell it what you see if your screen looks different.</li>
      </ol>
      <label class="field">
        <span class="field-label">Phone model (optional)</span>
        <input type="text" placeholder="For example Samsung Galaxy A15" bind:value={phoneModel} oninput={() => (copiedPrompt = false)} />
      </label>
      <textarea readonly rows="9" aria-label="Prompt for an AI assistant" value={prompt}></textarea>
      <div class="row">
        <button class="primary" onclick={copyPrompt}>{copiedPrompt ? 'Copied' : 'Copy prompt'}</button>
      </div>
      {#if copiedPrompt}
        <p class="hint" role="status" transition:slide={{ duration: 180 }}>
          Now paste it into your AI assistant. The prompt holds nothing about your family or your child.
        </p>
      {/if}
    </div>
  </details>
</section>

<style>
  .guide {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 40px;
    max-width: 640px;
  }
  h2 {
    font-size: 20px;
    line-height: 28px;
    margin: 0;
  }
  .hint {
    color: var(--ink-soft);
    font-size: 14px;
    margin: 0;
  }
  .steps {
    list-style: none;
    counter-reset: step;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .steps > li {
    counter-increment: step;
    position: relative;
    padding-left: 40px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .steps > li::before {
    content: counter(step);
    position: absolute;
    left: 0;
    top: -2px;
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    font-weight: 500;
    font-size: 14px;
  }
  .step-title {
    font-size: 15px;
    font-weight: 500;
  }
  .download {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }
  .qr {
    width: 160px;
    height: 160px;
    border-radius: var(--radius-md);
    /* QR needs a light quiet zone to scan reliably, in every theme. */
    background: #ffffff;
  }
  .download-side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 280px;
  }
  .row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--control-h);
    padding: 0 16px;
    border-radius: var(--radius-pill);
    font-weight: 500;
    text-decoration: none;
    background: var(--surface-2);
    color: var(--ink);
    transition: background-color var(--transition);
  }
  .button.primary {
    background: var(--primary);
    color: var(--on-primary);
  }
  @media (hover: hover) {
    .button.primary:hover {
      background: var(--primary-hover);
    }
  }
  code {
    font-family: var(--font-mono);
    font-size: 13px;
  }
  .ai-help {
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-lg);
    padding: 4px 16px;
  }
  .ai-help summary {
    cursor: pointer;
    min-height: var(--control-h);
    display: flex;
    align-items: center;
    font-size: 15px;
    font-weight: 500;
  }
  .ai-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-bottom: 16px;
  }
  .ai-steps {
    margin: 0;
    padding-left: 20px;
    display: grid;
    gap: 6px;
    font-size: 14px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .field-label {
    font-size: 13px;
    color: var(--ink-soft);
  }
  textarea {
    font-size: 13px;
    color: var(--ink);
    background: var(--surface-2);
    resize: vertical;
  }
  .row button {
    align-self: flex-start;
  }
</style>
