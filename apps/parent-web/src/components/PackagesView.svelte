<script lang="ts">
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { type BlockList } from '@the-parent-app/packs/blockLists';
  import { type StarterChannel, type StarterPack } from '@the-parent-app/packs/starterPacks';
  import { entryId } from '@the-parent-app/core/entry';
  import { fadeIn } from '../lib/fadeIn';
  import { starterEntry } from '../lib/starterEntry';

  let {
    packs,
    blockLists,
    allowedIds,
    activeBlockIds,
    busyIds,
    onadd,
    onremove,
    onblock,
  }: {
    packs: readonly StarterPack[];
    blockLists: readonly BlockList[];
    allowedIds: ReadonlySet<string>;
    activeBlockIds: ReadonlySet<string>;
    busyIds: ReadonlySet<string>;
    onadd: (packId: string, channels: readonly StarterChannel[]) => void;
    onremove: (packId: string, channel: StarterChannel) => void;
    onblock: (listId: string, on: boolean) => void;
  } = $props();

  let open = $state<ReadonlySet<string>>(new Set());

  const isAllowed = (channel: StarterChannel) => allowedIds.has(entryId(starterEntry(channel, 0)));
  const ages = (pack: StarterPack) => `Ages ${Math.min(...pack.channels.map((c) => c.minAge))}+`;

  function toggle(id: string) {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    open = next;
  }
</script>

<div class="vhead"><h2 class="ytheading">Packages</h2></div>
<p class="sub packs-intro">
  Hand-picked channels, grouped by topic. Add a whole package or pick channels one by one. Each channel has the
  youngest age we'd suggest it for.
</p>

<ul class="packs">
  {#each packs as pack (pack.id)}
    {@const missing = pack.channels.filter((c) => !isAllowed(c))}
    {@const expanded = open.has(pack.id)}
    {@const busy = busyIds.has(pack.id)}
    <li class="pack">
      <div class="pack-avatars" aria-hidden="true">
        {#each pack.channels.slice(0, 5) as channel (channel.channelId)}
          <img use:fadeIn class="avatar" src={channel.avatarUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
        {/each}
      </div>
      <h3 class="pack-title">{pack.title}</h3>
      <p class="pack-blurb">{pack.blurb}</p>
      <p class="pack-meta">{ages(pack)}<span class="dot" aria-hidden="true"></span>{pack.channels.length} channels</p>
      <div class="pack-actions">
        {#if missing.length === 0}
          <button disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            All added
          </button>
        {:else}
          <button class="primary" aria-busy={busy} disabled={busy} onclick={() => onadd(pack.id, missing)}>
            {missing.length === pack.channels.length ? `Add all ${missing.length}` : `Add ${missing.length} more`}
          </button>
        {/if}
        <button class="ghost" aria-expanded={expanded} aria-controls={`pack-${pack.id}`} onclick={() => toggle(pack.id)}>
          {expanded ? 'Hide channels' : 'See channels'}
          <svg class="chev" class:up={expanded} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      {#if expanded}
        <ul class="pack-channels" id={`pack-${pack.id}`} transition:slide={{ duration: 220, easing: cubicOut }}>
          {#each pack.channels as channel (channel.channelId)}
            {@const added = isAllowed(channel)}
            <li class="pack-channel">
              <img use:fadeIn class="avatar" src={channel.avatarUrl} alt="" loading="lazy" referrerpolicy="no-referrer" />
              <div class="pack-channel-text">
                <span class="pack-channel-name">{channel.name}</span>
                <span class="pack-channel-why">{channel.minAge}+<span class="dot" aria-hidden="true"></span>{channel.why}</span>
              </div>
              <button
                class:primary={!added}
                aria-pressed={added}
                aria-label={added ? `Remove ${channel.name}` : `Add ${channel.name}`}
                disabled={busy}
                onclick={() => (added ? onremove(pack.id, channel) : onadd(pack.id, [channel]))}
              >
                {#if added}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  Added
                {:else}
                  Add
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </li>
  {/each}
</ul>

<h2 class="ytheading packs-section">Block lists</h2>
<p class="sub packs-intro">
  Your child can't watch these anyway, since nothing plays until you allow it. Switch a list on and requests from
  its channels are turned down for you, so you don't have to.
</p>

<ul class="packs">
  {#each blockLists as list (list.id)}
    {@const on = activeBlockIds.has(list.id)}
    <li class="pack">
      <div class="block-head">
        <h3 class="pack-title" id={`block-${list.id}`}>{list.title}</h3>
        <button
          class="ghost block-switch"
          role="switch"
          aria-checked={on}
          aria-labelledby={`block-${list.id}`}
          onclick={() => onblock(list.id, !on)}
        >
          <span class="switch" class:on aria-hidden="true"></span>
        </button>
      </div>
      <p class="pack-blurb">{list.blurb}</p>
      <p class="pack-meta block-names">{list.channels.map((c) => c.name).join(', ')}</p>
    </li>
  {/each}
</ul>
