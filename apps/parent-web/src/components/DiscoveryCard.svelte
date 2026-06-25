<script lang="ts">
  import { DropdownMenu } from 'bits-ui';
  import { type Candidate } from '@the-parent-app/youtube-curator/discover';

  let { candidate, allowed, onallow, onremove, onhide }: {
    candidate: Candidate;
    allowed: boolean;
    onallow: () => void;
    onremove: () => void;
    onhide: () => void;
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

  <button
    class={allowed ? 'disc-allow on' : 'disc-allow primary'}
    onclick={() => (allowed ? onremove() : onallow())}
  >
    {allowed ? '✓ Allowed' : 'Allow'}
  </button>
</article>
