<script lang="ts">
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import { timeAgo } from '../lib/timeAgo';
  import { TARGET_LABEL } from '../lib/targetLabel';

  let { request, nowMs, busy, onapprove, ondeny }: {
    request: AccessRequest;
    nowMs: number;
    busy: boolean;
    onapprove: () => void;
    ondeny: () => void;
  } = $props();
</script>

<article class="rcard">
  <div class="vthumb rthumb" class:round={request.target === 'channel'}>
    {#if request.thumbnailUrl}
      <img src={request.thumbnailUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
    {/if}
    <span class="vdur">{TARGET_LABEL[request.target]}</span>
  </div>
  <div class="rbody">
    <h3 class="vtitle">{request.title}</h3>
    {#if request.channelTitle}<p class="vchannel">{request.channelTitle}</p>{/if}
    <p class="vstats">Asked {timeAgo(request.createdAtMs, nowMs)}</p>
    <div class="ractions">
      <button class="primary" disabled={busy} onclick={onapprove}>Approve</button>
      <button class="danger" disabled={busy} onclick={ondeny}>Deny</button>
    </div>
  </div>
</article>
