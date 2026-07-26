<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { type PairingPayload } from '@the-parent-app/core/pairing';
  import {
    candidateToEntry,
    discoverSuggestions,
    type Candidate,
  } from '@the-parent-app/youtube-curator/discover';
  import { suggest } from '@the-parent-app/suggestions/suggest';
  import { createCuratorSession, type CuratorSession } from './lib/session';
  import { createCuratorStateStore } from './lib/curatorStateStore';
  import { createDemoClient } from './lib/demoClient';
  import TopBar from './components/TopBar.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import { type View } from './lib/views';
  import CategoryChips from './components/CategoryChips.svelte';
  import DiscoveryGrid from './components/DiscoveryGrid.svelte';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';

  let session = $state<CuratorSession | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let pool = $state<readonly Candidate[]>([]);
  let ranked = $state<readonly Candidate[]>([]);
  let hidden = $state<Set<string>>(new Set());
  let leaving = $state<Set<string>>(new Set());
  let error = $state<string | null>(null);

  let view = $state<View>('discover');
  let query = $state('');
  let category = $state('All');
  let sidebarCollapsed = $state(false);

  const TTL_MS = 1650;
  const pending = new Map<string, ReturnType<typeof setTimeout>>();

  let allowedIds = $derived(new Set(entries.map(entryId)));
  let visible = $derived(
    ranked
      .filter((c) => category === 'All' || c.category === category)
      .filter((c) => {
        const q = query.trim().toLowerCase();
        return q === '' || `${c.title} ${c.channelTitle}`.toLowerCase().includes(q);
      }),
  );

  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  async function refreshSuggestions() {
    const approvedIds = new Set(entries.map(entryId));
    const scored = await suggest({ approvedIds, pool }, { includeApproved: false });
    ranked = scored.map((s) => s.candidate).filter((c) => !hidden.has(c.id));
  }

  onMount(async () => {
    try {
      session = await createCuratorSession({
        client: createDemoClient(),
        store: createCuratorStateStore(),
      });
      entries = session.entries();
      pool = await discoverSuggestions();
      await refreshSuggestions();
    } catch (e) {
      error = message(e);
    }
  });

  async function removeId(id: string) {
    if (!session) return;
    await session.remove(id);
    entries = session.entries();
    await refreshSuggestions();
  }

  async function allowCandidate(c: Candidate) {
    if (!session) return;
    error = null;
    try {
      await session.add(candidateToEntry(c, Date.now()));
      entries = session.entries();
      leaving = new Set(leaving).add(c.id);
      const timer = setTimeout(() => {
        pending.delete(c.id);
        ranked = ranked.filter((x) => x.id !== c.id);
        const next = new Set(leaving);
        next.delete(c.id);
        leaving = next;
      }, TTL_MS);
      pending.set(c.id, timer);
    } catch (e) {
      error = message(e);
    }
  }

  async function undoCandidate(c: Candidate) {
    const timer = pending.get(c.id);
    if (timer) clearTimeout(timer);
    pending.delete(c.id);
    const next = new Set(leaving);
    next.delete(c.id);
    leaving = next;
    if (!session) return;
    await session.remove(entryId(candidateToEntry(c, 0)));
    entries = session.entries();
  }

  const removeCandidate = (c: Candidate) => removeId(entryId(candidateToEntry(c, 0)));
  const hideCandidate = async (c: Candidate) => {
    hidden = new Set(hidden).add(c.id);
    await refreshSuggestions();
  };
  const pair = (): Promise<PairingPayload | null> =>
    session ? session.pair() : Promise.resolve(null);
</script>

<TopBar {query} onsearch={(v) => (query = v)} ontoggle={() => (sidebarCollapsed = !sidebarCollapsed)} />

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<div class="ytbody">
  <Sidebar
    {view}
    collapsed={sidebarCollapsed}
    allowedCount={entries.length}
    onnavigate={(v) => (view = v)}
  />

  <main class="ytmain">
    {#key view}
      <div class="ytview" in:fade={{ duration: 140 }}>
        {#if view === 'discover'}
          <CategoryChips active={category} onselect={(c) => (category = c)} />
          <DiscoveryGrid
            candidates={visible}
            {allowedIds}
            leavingIds={leaving}
            ttlMs={TTL_MS}
            onallow={allowCandidate}
            onremove={removeCandidate}
            onhide={hideCandidate}
            onundo={undoCandidate}
          />
        {:else if view === 'allowed'}
          <h2 class="ytheading">Allowed</h2>
          <EntryList {entries} onremove={removeId} />
        {:else}
          <h2 class="ytheading">Pair a child device</h2>
          <PairPanel {pair} />
        {/if}
      </div>
    {/key}
  </main>
</div>
