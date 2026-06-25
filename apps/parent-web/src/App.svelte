<script lang="ts">
  import { onMount } from 'svelte';
  import { Tabs } from 'bits-ui';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { type PairResponse } from '@the-parent-app/sync-protocol/messages';
  import {
    candidateToEntry,
    discoverSuggestions,
    type Candidate,
  } from '@the-parent-app/youtube-curator/discover';
  import { suggest } from '@the-parent-app/suggestions/suggest';
  import { createCuratorSession, type CuratorSession } from './lib/session';
  import { createDemoClient } from './lib/demoClient';
  import DiscoveryGrid from './components/DiscoveryGrid.svelte';
  import AddEntryForm from './components/AddEntryForm.svelte';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';
  import ThemeSwitcher from './components/ThemeSwitcher.svelte';

  let session = $state<CuratorSession | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let pool = $state<readonly Candidate[]>([]);
  let ranked = $state<readonly Candidate[]>([]);
  let hidden = $state<Set<string>>(new Set());
  let leaving = $state<Set<string>>(new Set());
  let busy = $state(false);
  let error = $state<string | null>(null);

  const TTL_MS = 3500;
  const pending = new Map<string, ReturnType<typeof setTimeout>>();

  let allowedIds = $derived(new Set(entries.map(entryId)));

  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  // Ranked suggestions, with already-approved and hidden items removed. Approved
  // items "leave the feed" and are reviewed in the Allowed tab.
  async function refreshSuggestions() {
    const approvedIds = new Set(entries.map(entryId));
    const scored = await suggest({ approvedIds, pool }, { includeApproved: false });
    ranked = scored.map((s) => s.candidate).filter((c) => !hidden.has(c.id));
  }

  onMount(async () => {
    try {
      session = await createCuratorSession({ client: createDemoClient() });
      entries = session.entries();
      pool = await discoverSuggestions();
      await refreshSuggestions();
    } catch (e) {
      error = message(e);
    }
  });

  async function allowEntry(entry: WhitelistEntry) {
    if (!session) return;
    busy = true;
    error = null;
    try {
      await session.add(entry);
      entries = session.entries();
      await refreshSuggestions();
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }

  async function removeId(id: string) {
    if (!session) return;
    busy = true;
    try {
      await session.remove(id);
      entries = session.entries();
      await refreshSuggestions();
    } finally {
      busy = false;
    }
  }

  // Allowing a Discover card approves it immediately, then lets it linger with a
  // draining TTL ring before it fades out of the feed (into the Allowed tab).
  async function allowCandidate(c: Candidate) {
    if (!session) return;
    busy = true;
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
    } finally {
      busy = false;
    }
  }

  // Undo within the TTL window: cancel the pending removal and un-approve.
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
  const pair = (): Promise<PairResponse | null> =>
    session ? session.pair() : Promise.resolve(null);
</script>

<main>
  <header class="topbar">
    <div class="brand">
      <h1>The Parent App</h1>
      <p class="tagline">You can't filter the whole world. You can build one good room in it.</p>
    </div>
    <ThemeSwitcher />
  </header>

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  <Tabs.Root value="discover">
    <Tabs.List class="tablist">
      <Tabs.Trigger value="discover" class="tab">Discover</Tabs.Trigger>
      <Tabs.Trigger value="allowed" class="tab">Allowed ({entries.length})</Tabs.Trigger>
      <Tabs.Trigger value="manual" class="tab">Add manually</Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content value="discover">
      <p class="sub">
        Browse and approve. Tap <strong>Allow</strong> to add it to your child's whitelist; it then
        moves to the Allowed tab and leaves this feed. Suggestions live here, in the Parent app -
        never in the child's.
      </p>
      <DiscoveryGrid
        candidates={ranked}
        {allowedIds}
        leavingIds={leaving}
        ttlMs={TTL_MS}
        onallow={allowCandidate}
        onremove={removeCandidate}
        onhide={hideCandidate}
        onundo={undoCandidate}
      />
    </Tabs.Content>

    <Tabs.Content value="allowed">
      <EntryList {entries} onremove={removeId} />
    </Tabs.Content>

    <Tabs.Content value="manual">
      <AddEntryForm {busy} onadd={allowEntry} />
    </Tabs.Content>
  </Tabs.Root>

  <PairPanel {pair} />
</main>

<style>
  main {
    max-width: 1080px;
    margin: 0 auto;
    padding: 36px 24px 96px;
  }
  .topbar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    margin-bottom: 32px;
  }
  h1 {
    margin: 0;
    font-size: 30px;
    font-weight: 700;
  }
  .tagline {
    margin: 6px 0 0;
    color: var(--ink-soft);
    font-style: italic;
    max-width: 46ch;
    text-wrap: balance;
  }
  .error {
    background: var(--danger-soft);
    color: var(--danger);
    border: var(--border-width) solid var(--danger);
    border-radius: var(--radius-sm);
    padding: 10px 14px;
  }
</style>
