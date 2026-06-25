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

<article class="disc-card">
  <div class="disc-thumb">
    <img src={candidate.thumbnailUrl} alt="" loading="lazy" />
    <span class="disc-kind">{candidate.kind}</span>
  </div>

  <div class="disc-body">
    <img class="disc-avatar" src={candidate.avatarUrl} alt="" />
    <div class="disc-text">
      <h3>{candidate.title}</h3>
      <p>{candidate.channelTitle}</p>
      <p>{candidate.meta}</p>
    </div>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="disc-more" aria-label="More options">⋮</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content class="menu" sideOffset={6} align="end">
          <DropdownMenu.Item class="menu-item" onSelect={onhide}>Hide from suggestions</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>

  {#if leaving}
    <button class="disc-allow undo" onclick={onundo}>
      Undo
      <ProgressBorder durationMs={ttlMs} />
    </button>
  {:else if allowed}
    <button class="disc-allow on" onclick={onremove}>✓ Added</button>
  {:else}
    <button class="disc-allow primary" onclick={onallow}>Allow</button>
  {/if}
</article>
