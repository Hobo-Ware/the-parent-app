<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import { fadeIn } from '../lib/fadeIn';
  import { splitRequests } from '../lib/splitRequests';
  import { TARGET_LABEL } from '../lib/targetLabel';
  import { timeAgo } from '../lib/timeAgo';
  import RequestCard from './RequestCard.svelte';
  import VideoGridSkeleton from './VideoGridSkeleton.svelte';

  let {
    requests,
    state,
    nowMs,
    refreshing,
    busyIds,
    undoIds,
    onrefresh,
    onapprove,
    ondeny,
    onremove,
    onundo,
  }: {
    requests: readonly AccessRequest[];
    state: 'loading' | 'ready' | 'failed';
    nowMs: number;
    refreshing: boolean;
    busyIds: ReadonlySet<string>;
    undoIds: ReadonlySet<string>;
    onrefresh: () => void;
    onapprove: (request: AccessRequest) => void;
    ondeny: (request: AccessRequest) => void;
    onremove: (request: AccessRequest) => void;
    onundo: (request: AccessRequest) => void;
  } = $props();

  let split = $derived(splitRequests(requests));
  let loaded = $derived(state === 'ready');
</script>

<div class="vhead">
  <h2 class="ytheading">Requests</h2>
  <button class="refresh" onclick={onrefresh} disabled={state === 'loading' || refreshing} aria-busy={refreshing}>
    <svg class:turning={refreshing} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
    </svg>
    Refresh
  </button>
</div>

{#if state === 'loading'}
  <VideoGridSkeleton count={4} />
{:else if state === 'failed'}
  <div class="empty-note" role="alert" in:fade={{ duration: 160 }}>
    <p class="lead">Requests could not load</p>
    <p class="sub">Check your connection, then press Refresh.</p>
  </div>
{:else if split.pending.length === 0}
  <div class="empty-note" in:fade={{ duration: 160 }}>
    <p class="lead">Nothing is waiting for you</p>
    <p class="sub">When your child taps Ask to watch, it shows up here. Nothing plays until you approve it.</p>
  </div>
{:else}
  <ul class="vgrid">
    {#each split.pending as request (request.id)}
      <li
        animate:flip={{ duration: 240, easing: cubicOut }}
        in:fade={{ duration: 160 }}
        out:scale={{ duration: 180, start: 0.94, easing: cubicOut }}
      >
        <RequestCard
          {request}
          {nowMs}
          busy={busyIds.has(request.id)}
          onapprove={() => onapprove(request)}
          ondeny={() => ondeny(request)}
        />
      </li>
    {/each}
  </ul>
{/if}

{#if loaded && split.history.length > 0}
  <details class="history">
    <summary>History <span class="hcount">{split.history.length}</span></summary>
    <ul class="hlist">
      {#each split.history as request (request.id)}
        <li class="hrow" animate:flip={{ duration: 240, easing: cubicOut }} in:fade={{ duration: 160 }}>
          <div class="hthumb">
            {#if request.thumbnailUrl}
              <img use:fadeIn src={request.thumbnailUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
            {:else}
              <span class="avatar big" aria-hidden="true">{request.title.slice(0, 1)}</span>
            {/if}
          </div>
          <div class="htext">
            <span class="htitle">{request.title}</span>
            <span class="hmeta">
              <span class="hstatus" class:approved={request.status === 'approved'}>
                {request.status === 'approved' ? 'Approved' : 'Denied'}
              </span>
              <span class="dot" aria-hidden="true"></span>
              {TARGET_LABEL[request.target]}
              <span class="dot" aria-hidden="true"></span>
              {timeAgo(request.decidedAtMs ?? request.createdAtMs, nowMs)}
            </span>
          </div>
          {#if undoIds.has(request.id)}
            <button disabled={busyIds.has(request.id)} onclick={() => onundo(request)}>Undo</button>
          {:else if request.status === 'approved'}
            <button class="danger" disabled={busyIds.has(request.id)} onclick={() => onremove(request)}>
              Remove
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  </details>
{/if}

<style>
  .hcount {
    color: var(--ink-soft);
    font-weight: 400;
  }
  .turning {
    animation: turn 700ms var(--ease);
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
</style>
