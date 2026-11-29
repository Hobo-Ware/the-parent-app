<script lang="ts">
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { entryThumbnail } from '../lib/entryThumbnail';
  import { fadeIn } from '../lib/fadeIn';
  import { timeAgo } from '../lib/timeAgo';
  import { TARGET_LABEL } from '../lib/targetLabel';

  let { entries, nowMs, onremove }: {
    entries: readonly WhitelistEntry[];
    nowMs: number;
    onremove: (id: string) => void;
  } = $props();

  const KIND_LABEL: Record<Exclude<WhitelistEntry['kind'], 'youtube'>, string> = {
    website: 'Website',
    app: 'App',
    contact: 'Contact',
    domain: 'Domain',
  };

  const kindLabel = (entry: WhitelistEntry) =>
    entry.kind === 'youtube' ? TARGET_LABEL[entry.target] : KIND_LABEL[entry.kind];

  let newestFirst = $derived([...entries].sort((a, b) => b.addedAtMs - a.addedAtMs));
</script>

{#if entries.length === 0}
  <div class="empty-note">
    <p class="lead">Nothing is allowed yet</p>
    <p class="sub">Paste a YouTube link above, or approve a request. Only what you let in ever reaches your child.</p>
  </div>
{:else}
  <ul class="hlist">
    {#each newestFirst as entry (entryId(entry))}
      {@const thumb = entryThumbnail(entry)}
      <li
        class="hrow"
        animate:flip={{ duration: 240, easing: cubicOut }}
        out:scale={{ duration: 180, start: 0.96, easing: cubicOut }}
      >
        <div class="hthumb">
          {#if thumb}
            <img use:fadeIn src={thumb} alt="" loading="lazy" referrerpolicy="no-referrer" />
          {:else}
            <span class="avatar big" aria-hidden="true">{entry.title.slice(0, 1)}</span>
          {/if}
        </div>
        <div class="htext">
          <span class="htitle">{entry.title}</span>
          <span class="hmeta">
            {kindLabel(entry)}
            <span class="dot" aria-hidden="true"></span>
            Added {timeAgo(entry.addedAtMs, nowMs)}
          </span>
        </div>
        <button class="danger" onclick={() => onremove(entryId(entry))} aria-label={`Remove ${entry.title}`}>
          Remove
        </button>
      </li>
    {/each}
  </ul>
{/if}
