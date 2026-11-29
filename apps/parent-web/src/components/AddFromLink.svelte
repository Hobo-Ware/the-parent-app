<script lang="ts">
  import { slide } from 'svelte/transition';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { isYouTubeShorts } from '@the-parent-app/core/isYouTubeShorts';
  import { parseYouTubeRef } from '@the-parent-app/core/youtubeRef';
  import { type LookupResponse } from '@the-parent-app/sync-protocol/messages';
  import { type EntryDraft } from '../lib/formEntry';
  import { requestToEntry } from '../lib/requestToEntry';
  import { fadeIn } from '../lib/fadeIn';
  import { TARGET_LABEL } from '../lib/targetLabel';
  import AddEntryForm from './AddEntryForm.svelte';

  let { lookup, allowedIds, onallow }: {
    lookup: (url: string) => Promise<LookupResponse | null>;
    allowedIds: ReadonlySet<string>;
    onallow: (entry: WhitelistEntry) => Promise<void>;
  } = $props();

  type Status =
    | { kind: 'idle' }
    | { kind: 'looking' }
    | { kind: 'found'; preview: LookupResponse }
    | { kind: 'shorts' }
    | { kind: 'manual'; message: string; initial: Partial<EntryDraft> };

  let url = $state('');
  let status = $state<Status>({ kind: 'idle' });
  let saving = $state(false);

  function manualDraft(input: string): Partial<EntryDraft> {
    const ref = parseYouTubeRef(input);
    if (!ref || ref.target === 'handle') return { kind: 'youtube' };
    return { kind: 'youtube', target: ref.target, value: ref.refId };
  }

  async function submit(event: Event) {
    event.preventDefault();
    const input = url.trim();
    if (!input) return;
    if (isYouTubeShorts(input)) {
      status = { kind: 'shorts' };
      return;
    }
    status = { kind: 'looking' };
    try {
      const preview = await lookup(input);
      status = preview
        ? { kind: 'found', preview }
        : {
            kind: 'manual',
            message: 'We could not find that on YouTube. You can still add it by hand below.',
            initial: manualDraft(input),
          };
    } catch {
      status = {
        kind: 'manual',
        message: 'The lookup did not work right now. You can still add it by hand below.',
        initial: manualDraft(input),
      };
    }
  }

  async function allow(entry: WhitelistEntry) {
    saving = true;
    try {
      await onallow(entry);
      url = '';
      status = { kind: 'idle' };
    } finally {
      saving = false;
    }
  }
</script>

<section class="addlink">
  <form class="addlink-row" onsubmit={submit}>
    <label class="visually-hidden" for="yt-link">YouTube link</label>
    <input
      id="yt-link"
      type="url"
      inputmode="url"
      autocomplete="off"
      placeholder="Paste a YouTube link to a video, channel, or playlist"
      bind:value={url}
    />
    <button type="submit" disabled={!url.trim() || status.kind === 'looking'} aria-busy={status.kind === 'looking'}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5 21 21" />
      </svg>
      Look up
    </button>
  </form>

  {#if status.kind === 'shorts'}
    <p class="notice" role="status" transition:slide={{ duration: 180 }}>
      Shorts are blocked, so this link cannot be added.
    </p>
  {:else if status.kind === 'looking' || status.kind === 'found'}
    <div class="preview" transition:slide={{ duration: 180 }}>
      {#if status.kind === 'found'}
        {@const preview = status.preview}
        {@const entry = requestToEntry(preview, Date.now())}
        <div class="vthumb pthumb" class:round={preview.target === 'channel'}>
          {#if preview.thumbnailUrl}
            <img use:fadeIn src={preview.thumbnailUrl} alt="" referrerpolicy="no-referrer" />
          {:else}
            <span class="avatar big" aria-hidden="true">{preview.title.slice(0, 1)}</span>
          {/if}
        </div>
        <div class="ptext">
          <span class="kind-pill">{TARGET_LABEL[preview.target]}</span>
          <h3 class="vtitle">{preview.title}</h3>
          {#if preview.channelTitle}<p class="vchannel">{preview.channelTitle}</p>{/if}
          {#if allowedIds.has(entryId(entry))}
            <p class="vstats">Already allowed</p>
          {:else}
            <button class="primary" disabled={saving} aria-busy={saving} onclick={() => allow(entry)}>
              Allow
            </button>
          {/if}
        </div>
      {:else}
        <span class="vthumb skel" aria-hidden="true"></span>
        <div class="ptext" aria-hidden="true">
          <span class="skel skel-line" style:width="18%"></span>
          <span class="skel skel-line" style:width="80%"></span>
          <span class="skel skel-line" style:width="45%"></span>
          <span class="skel lookup-btn"></span>
        </div>
      {/if}
    </div>
  {:else if status.kind === 'manual'}
    <div transition:slide={{ duration: 180 }}>
      <p class="notice" role="status">{status.message}</p>
      {#key status}
        <AddEntryForm busy={saving} initial={status.initial} onadd={allow} />
      {/key}
    </div>
  {/if}
</section>

<style>
  .lookup-btn {
    width: 84px;
    height: var(--control-h);
    margin-top: 8px;
    border-radius: var(--radius-pill);
  }
</style>
