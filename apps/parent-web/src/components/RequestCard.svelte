<script lang="ts">
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import { fadeIn } from '../lib/fadeIn';
  import { timeAgo } from '../lib/timeAgo';
  import { TARGET_LABEL } from '../lib/targetLabel';

  let { request, nowMs, busy, onapprove, ondeny }: {
    request: AccessRequest;
    nowMs: number;
    busy: boolean;
    onapprove: () => void;
    ondeny: () => void;
  } = $props();

  let byline = $derived(request.channelTitle ?? request.title);
</script>

<article class="vcard">
  <div class="vthumb" class:round={request.target === 'channel'}>
    {#if request.thumbnailUrl}
      <img use:fadeIn src={request.thumbnailUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
    {:else}
      <span class="avatar big" aria-hidden="true">{request.title.slice(0, 1)}</span>
    {/if}
    <span class="vbadge">{TARGET_LABEL[request.target]}</span>
  </div>
  <div class="vmeta">
    <span class="avatar" aria-hidden="true">{byline.slice(0, 1)}</span>
    <div class="vbody">
      <h3 class="vtitle" title={request.title}>{request.title}</h3>
      {#if request.channelTitle}<p class="vchannel">{request.channelTitle}</p>{/if}
      <p class="vstats">Asked {timeAgo(request.createdAtMs, nowMs)}</p>
      <div class="vactions">
        <button class="primary" disabled={busy} onclick={onapprove}>Approve</button>
        <button disabled={busy} onclick={ondeny}>Deny</button>
      </div>
    </div>
  </div>
</article>
