<script lang="ts">
  import { type WhitelistEntry } from '@the-parent-app/core/entry';
  import { draftToEntry, emptyDraft, VALUE_LABEL, type EntryDraft } from '../lib/formEntry';

  let { busy, onadd }: { busy: boolean; onadd: (entry: WhitelistEntry) => void } = $props();

  let draft = $state<EntryDraft>(emptyDraft());
  let candidate = $derived(draftToEntry(draft, Date.now()));

  function submit(event: Event) {
    event.preventDefault();
    if (!candidate) return;
    onadd(candidate);
    draft = emptyDraft();
  }
</script>

<form onsubmit={submit}>
  <div class="row">
    <label>
      <span>Kind</span>
      <select bind:value={draft.kind}>
        <option value="youtube">YouTube</option>
        <option value="website">Website</option>
        <option value="app">App</option>
        <option value="domain">Domain</option>
        <option value="contact">Contact</option>
      </select>
    </label>

    {#if draft.kind === 'youtube'}
      <label>
        <span>Target</span>
        <select bind:value={draft.target}>
          <option value="channel">Channel</option>
          <option value="playlist">Playlist</option>
          <option value="video">Video</option>
        </select>
      </label>
    {/if}
  </div>

  <label>
    <span>{VALUE_LABEL[draft.kind]}</span>
    <input bind:value={draft.value} placeholder="value to allow" />
  </label>

  <label>
    <span>Title (what your child sees)</span>
    <input bind:value={draft.title} placeholder="e.g. Science for Kids" />
  </label>

  <button class="primary" type="submit" disabled={!candidate || busy}>
    {busy ? 'Saving…' : 'Allow this'}
  </button>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .row {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    flex: 1;
    min-width: 140px;
  }
  label span {
    font-size: 12px;
    color: var(--ink-soft);
  }
  button {
    align-self: flex-start;
  }
</style>
