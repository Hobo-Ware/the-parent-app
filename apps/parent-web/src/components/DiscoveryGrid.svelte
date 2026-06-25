<script lang="ts">
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { entryId } from '@the-parent-app/core/entry';
  import { candidateToEntry, type Candidate } from '@the-parent-app/youtube-curator/discover';
  import DiscoveryCard from './DiscoveryCard.svelte';

  let { candidates, allowedIds, leavingIds, ttlMs, onallow, onremove, onhide, onundo }: {
    candidates: readonly Candidate[];
    allowedIds: ReadonlySet<string>;
    leavingIds: ReadonlySet<string>;
    ttlMs: number;
    onallow: (candidate: Candidate) => void;
    onremove: (candidate: Candidate) => void;
    onhide: (candidate: Candidate) => void;
    onundo: (candidate: Candidate) => void;
  } = $props();

  const idOf = (candidate: Candidate) => entryId(candidateToEntry(candidate, 0));
</script>

{#if candidates.length === 0}
  <p class="sub">No suggestions left to review. Nicely curated.</p>
{:else}
  <div class="disc-grid">
    {#each candidates as candidate (candidate.id)}
      <div
        class="disc-cell"
        animate:flip={{ duration: 320, easing: cubicOut }}
        out:scale={{ duration: 300, start: 0.92, opacity: 0, easing: cubicOut }}
      >
        <DiscoveryCard
          {candidate}
          {ttlMs}
          allowed={allowedIds.has(idOf(candidate))}
          leaving={leavingIds.has(candidate.id)}
          onallow={() => onallow(candidate)}
          onremove={() => onremove(candidate)}
          onhide={() => onhide(candidate)}
          onundo={() => onundo(candidate)}
        />
      </div>
    {/each}
  </div>
{/if}
