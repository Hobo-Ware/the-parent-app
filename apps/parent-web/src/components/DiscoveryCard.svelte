<script lang="ts">
  import { fade } from 'svelte/transition';
  import { DropdownMenu } from 'bits-ui';
  import { type Candidate } from '@the-parent-app/youtube-curator/discover';

  let { candidate, allowed, leaving, ttlMs, onallow, onremove, onhide }: {
    candidate: Candidate;
    allowed: boolean;
    leaving: boolean;
    ttlMs: number;
    onallow: () => void;
    onremove: () => void;
    onhide: () => void;
  } = $props();
</script>

<article class="disc-card" class:leaving out:fade={{ duration: 280 }}>
  <div class="disc-thumb">
    <img src={candidate.thumbnailUrl} alt="" loading="lazy" />
    <span class="disc-kind">{candidate.kind}</span>
    {#if leaving}
      <span class="ttl-ring" style="--ttl-ms: {ttlMs}ms"></span>
    {/if}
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

  <button
    class={allowed ? 'disc-allow on' : 'disc-allow primary'}
    onclick={() => (allowed ? onremove() : onallow())}
  >
    {allowed ? '✓ Added' : 'Allow'}
  </button>
</article>
