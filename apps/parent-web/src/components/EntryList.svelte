<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { entryThumbnail } from '../lib/entryThumbnail';
  import { type ThumbnailMap } from '../lib/lookedUpThumbnails';
  import { fadeIn } from '../lib/fadeIn';
  import { timeAgo } from '../lib/timeAgo';
  import { TARGET_LABEL } from '../lib/targetLabel';

  let { entries, thumbnails, nowMs, onremove, onbrowse }: {
    entries: readonly WhitelistEntry[];
    thumbnails: ThumbnailMap;
    nowMs: number;
    onremove: (id: string) => void;
    onbrowse: () => void;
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
    <p class="sub">Paste a YouTube link above, approve a request, or start with a package of hand-picked channels. Only what you let in ever reaches your child.</p>
    <button class="primary" onclick={onbrowse}>Browse packages</button>
  </div>
{:else}
  <ul class="hlist">
    {#each newestFirst as entry (entryId(entry))}
      {@const videoThumb = entryThumbnail(entry)}
      {@const avatar = videoThumb ? null : (thumbnails[entryId(entry)] ?? null)}
      <li
        class="hrow"
        animate:flip={{ duration: 240, easing: cubicOut }}
        out:scale={{ duration: 180, start: 0.96, easing: cubicOut }}
      >
        <div class="hthumb">
          {#if videoThumb}
            <img use:fadeIn src={videoThumb} alt="" loading="lazy" referrerpolicy="no-referrer" />
          {:else if avatar}
            <img use:fadeIn class="avatar big" src={avatar} alt="" loading="lazy" referrerpolicy="no-referrer" />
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
        <DropdownMenu.Root>
          <DropdownMenu.Trigger class="icon-btn row-menu" aria-label={`More for ${entry.title}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content class="menu" align="end" sideOffset={4}>
              <DropdownMenu.Item class="menu-item icon-item" onSelect={() => onremove(entryId(entry))}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                Remove from Allowed
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </li>
    {/each}
  </ul>
{/if}
