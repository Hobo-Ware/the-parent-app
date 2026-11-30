<script lang="ts" module>
  import { type WatchTimeResponse } from '@the-parent-app/sync-protocol/messages';

  export type WatchTimeState =
    | { readonly kind: 'loading' }
    | { readonly kind: 'failed' }
    | { readonly kind: 'ready'; readonly data: WatchTimeResponse };
</script>

<script lang="ts">
  import { entryId } from '@the-parent-app/core/entry';
  import { type ThumbnailMap } from '../lib/lookedUpThumbnails';
  import { fadeIn } from '../lib/fadeIn';
  import { requestToEntry } from '../lib/requestToEntry';
  import { watchDuration, watchShares } from '../lib/watchShares';

  let { state, thumbnails }: { state: WatchTimeState; thumbnails: ThumbnailMap } = $props();

  const SLOTS = 5;
  let shares = $derived(state.kind === 'ready' ? watchShares(state.data.channels, SLOTS) : null);
  let days = $derived(state.kind === 'ready' ? state.data.days : 30);

  const channelAvatar = (channelId: string, title: string) =>
    thumbnails[entryId(requestToEntry({ target: 'channel', refId: channelId, title }, 0))];
</script>

<section class="watch" aria-labelledby="watch-title" aria-busy={state.kind === 'loading'}>
  <div class="watch-head">
    <h3 class="watch-title" id="watch-title">Most watched</h3>
    <span class="watch-sub">
      Last {days} days
      {#if shares && shares.totalSeconds > 0}
        <span class="dot" aria-hidden="true"></span>{watchDuration(shares.totalSeconds)} in total
      {/if}
    </span>
  </div>

  <div class="watch-body">
    {#if state.kind === 'loading'}
      {#each [0, 1, 2] as slot (slot)}
        <div class="watch-row" aria-hidden="true">
          <span class="avatar skel"></span>
          <span class="skel skel-line watch-skel"></span>
        </div>
      {/each}
    {:else if state.kind === 'failed'}
      <p class="watch-empty">Couldn't load watch time. It will try again next time you open Allowed.</p>
    {:else if shares && shares.rows.length > 0}
      <ol class="watch-list">
        {#each shares.rows as row (row.channelId ?? 'other')}
          {@const avatar = row.channelId ? channelAvatar(row.channelId, row.title) : undefined}
          <li class="watch-row">
            {#if avatar}
              <img use:fadeIn class="avatar" src={avatar} alt="" loading="lazy" referrerpolicy="no-referrer" />
            {:else}
              <span class="avatar" aria-hidden="true">{row.channelId ? row.title.slice(0, 1) : '+'}</span>
            {/if}
            <div class="watch-main">
              <div class="watch-line">
                <span class="watch-name">{row.title}</span>
                <span class="watch-num">{row.percent}%<span class="watch-time">{watchDuration(row.seconds)}</span></span>
              </div>
              <span class="watch-bar" class:other={!row.channelId} aria-hidden="true">
                <span style:transform={`scaleX(${Math.max(row.percent, 1) / 100})`}></span>
              </span>
            </div>
          </li>
        {/each}
      </ol>
    {:else}
      <p class="watch-empty">Nothing watched yet. Once your child plays videos, the channels they watch most show up here.</p>
    {/if}
  </div>
  <p class="watch-note">Only time per channel is shared, never which videos or when. Older days are deleted.</p>
</section>
