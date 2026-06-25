<script lang="ts">
  import { entryId } from '@the-parent-app/core/entry';
  import { candidateToEntry, type Candidate } from '@the-parent-app/youtube-curator/discover';
  import DiscoveryCard from './DiscoveryCard.svelte';

  let { candidates, allowedIds, onallow, onremove, onhide }: {
    candidates: readonly Candidate[];
    allowedIds: ReadonlySet<string>;
    onallow: (candidate: Candidate) => void;
    onremove: (candidate: Candidate) => void;
    onhide: (candidate: Candidate) => void;
  } = $props();

  const idOf = (candidate: Candidate) => entryId(candidateToEntry(candidate, 0));
</script>

{#if candidates.length === 0}
  <p class="sub">No suggestions left to review. Nicely curated.</p>
{:else}
  <div class="disc-grid">
    {#each candidates as candidate (candidate.id)}
      <DiscoveryCard
        {candidate}
        allowed={allowedIds.has(idOf(candidate))}
        onallow={() => onallow(candidate)}
        onremove={() => onremove(candidate)}
        onhide={() => onhide(candidate)}
      />
    {/each}
  </div>
{/if}
