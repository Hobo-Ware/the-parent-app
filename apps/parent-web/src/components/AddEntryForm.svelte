<script lang="ts">
  import { Select } from 'bits-ui';
  import { type WhitelistEntry, type WhitelistEntryKind } from '@the-parent-app/core/entry';
  import {
    draftToEntry,
    emptyDraft,
    VALUE_LABEL,
    type EntryDraft,
    type YouTubeTarget,
  } from '../lib/formEntry';

  let { busy, onadd, initial }: {
    busy: boolean;
    onadd: (entry: WhitelistEntry) => void;
    initial?: Partial<EntryDraft>;
  } = $props();

  const startDraft = (): EntryDraft => ({ ...emptyDraft(), ...initial });
  let draft = $state<EntryDraft>(startDraft());
  let candidate = $derived(draftToEntry(draft, Date.now()));

  const KINDS: { value: WhitelistEntryKind; label: string }[] = [
    { value: 'youtube', label: 'YouTube' },
    { value: 'website', label: 'Website' },
    { value: 'app', label: 'App' },
    { value: 'domain', label: 'Domain' },
    { value: 'contact', label: 'Contact' },
  ];
  const TARGETS: { value: YouTubeTarget; label: string }[] = [
    { value: 'channel', label: 'Channel' },
    { value: 'playlist', label: 'Playlist' },
    { value: 'video', label: 'Video' },
  ];

  let kindLabel = $derived(KINDS.find((k) => k.value === draft.kind)?.label ?? 'Select');
  let targetLabel = $derived(TARGETS.find((t) => t.value === draft.target)?.label ?? 'Select');

  function submit(event: Event) {
    event.preventDefault();
    if (!candidate) return;
    onadd(candidate);
    draft = startDraft();
  }
</script>

<form onsubmit={submit}>
  <p class="sub">Add an item by hand with its id and the title your child will see.</p>
  <div class="row">
    <label>
      <span>Kind</span>
      <Select.Root
        type="single"
        value={draft.kind}
        onValueChange={(v) => {
          if (v) draft.kind = v as WhitelistEntryKind;
        }}
      >
        <Select.Trigger class="sel-trigger">{kindLabel}<span aria-hidden="true">▾</span></Select.Trigger>
        <Select.Portal>
          <Select.Content class="sel-content">
            {#each KINDS as k (k.value)}
              <Select.Item class="sel-item" value={k.value} label={k.label}>{k.label}</Select.Item>
            {/each}
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </label>

    {#if draft.kind === 'youtube'}
      <label>
        <span>Target</span>
        <Select.Root
          type="single"
          value={draft.target}
          onValueChange={(v) => {
            if (v) draft.target = v as YouTubeTarget;
          }}
        >
          <Select.Trigger class="sel-trigger">{targetLabel}<span aria-hidden="true">▾</span></Select.Trigger>
          <Select.Portal>
            <Select.Content class="sel-content">
              {#each TARGETS as t (t.value)}
                <Select.Item class="sel-item" value={t.value} label={t.label}>{t.label}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Portal>
        </Select.Root>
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
