<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import { type Candidate } from '@the-parent-app/youtube-curator/discover';
  import ProgressBorder from './ProgressBorder.svelte';

  let { candidate, allowed, leaving, ttlMs, onallow, onremove, onhide, onundo }: {
    candidate: Candidate;
    allowed: boolean;
    leaving: boolean;
    ttlMs: number;
    onallow: () => void;
    onremove: () => void;
    onhide: () => void;
    onundo: () => void;
  } = $props();
</script>

<article class="vcard">
  <div class="vthumb">
    <img src={candidate.thumbnailUrl} alt="" loading="lazy" />
    {#if candidate.durationLabel}
      <span class="vdur">{candidate.durationLabel}</span>
    {/if}

    {#if leaving}
      <button class="vallow undo" onclick={onundo}>
        Undo
        <ProgressBorder durationMs={ttlMs} radius={999} />
      </button>
    {:else if allowed}
      <button class="vallow on" onclick={onremove}>✓ Added</button>
    {:else}
      <button class="vallow" onclick={onallow}>+ Allow</button>
    {/if}
  </div>

  <div class="vinfo">
    <img class="vavatar" src={candidate.avatarUrl} alt="" />
    <div class="vtext">
      <h3 class="vtitle">{candidate.title}</h3>
      <p class="vchannel">{candidate.channelTitle}</p>
      {#if candidate.stats}<p class="vstats">{candidate.stats}</p>{/if}
    </div>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="vmore" aria-label="More options">⋮</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="menu" sideOffset={6} align="end">
          <DropdownMenu.Item class="menu-item" onSelect={onhide}>Hide from suggestions</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>
</article>
