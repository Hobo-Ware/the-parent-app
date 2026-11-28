<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import { splitRequests } from '../lib/splitRequests';
  import { TARGET_LABEL } from '../lib/targetLabel';
  import { timeAgo } from '../lib/timeAgo';
  import RequestCard from './RequestCard.svelte';

  let {
    requests,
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
</script>

<div class="rhead">
  <h2 class="ytheading">Requests</h2>
  <button onclick={onrefresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</button>
</div>

{#if split.pending.length === 0}
  <div class="empty-note">
    <p class="lead">Nothing is waiting for you.</p>
    <p class="sub">When your child taps Ask to watch, it shows up here. Nothing plays until you approve it.</p>
  </div>
{:else}
  <div class="rgrid">
    {#each split.pending as request (request.id)}
      <div animate:flip={{ duration: 220 }} out:scale={{ duration: 180, start: 0.94, easing: cubicOut }}>
        <RequestCard
          {request}
          {nowMs}
          busy={busyIds.has(request.id)}
          onapprove={() => onapprove(request)}
          ondeny={() => ondeny(request)}
        />
      </div>
    {/each}
  </div>
{/if}

{#if split.history.length > 0}
  <details class="history">
    <summary>History ({split.history.length})</summary>
    <ul class="hlist">
      {#each split.history as request (request.id)}
        <li class="hrow" animate:flip={{ duration: 220 }} in:fade={{ duration: 160 }}>
          <div class="hthumb">
            {#if request.thumbnailUrl}
              <img src={request.thumbnailUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
            {/if}
          </div>
          <div class="htext">
            <span class="htitle">{request.title}</span>
            <span class="hmeta">
              {TARGET_LABEL[request.target]}
              <span class="hstatus" class:approved={request.status === 'approved'}>
                {request.status === 'approved' ? 'Approved' : 'Denied'}
              </span>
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
