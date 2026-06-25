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
  import { createCuratorSession, type CuratorSession } from './lib/session';
  import { createDemoClient } from './lib/demoClient';
  import DiscoveryGrid from './components/DiscoveryGrid.svelte';
  import AddEntryForm from './components/AddEntryForm.svelte';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';

  let session = $state<CuratorSession | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let suggestions = $state<readonly Candidate[]>([]);
  let hidden = $state<Set<string>>(new Set());
  let busy = $state(false);
  let error = $state<string | null>(null);

  let allowedIds = $derived(new Set(entries.map(entryId)));
  let visibleSuggestions = $derived(suggestions.filter((c) => !hidden.has(c.id)));

  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  onMount(async () => {
    try {
      session = await createCuratorSession({ client: createDemoClient() });
      entries = session.entries();
      suggestions = await discoverSuggestions();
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
    } finally {
      busy = false;
    }
  }

  const allowCandidate = (c: Candidate) => allowEntry(candidateToEntry(c, Date.now()));
  const removeCandidate = (c: Candidate) => removeId(entryId(candidateToEntry(c, 0)));
  const hideCandidate = (c: Candidate) => {
    hidden = new Set(hidden).add(c.id);
  };
  const pair = (): Promise<PairResponse | null> =>
    session ? session.pair() : Promise.resolve(null);
</script>

<main>
  <header>
    <h1>The Parent App</h1>
    <p class="tagline">You can't filter the whole world. You can build one good room in it.</p>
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
        Browse and approve. Tap <strong>Allow</strong> to add it to your child's whitelist. These
        suggestions live here, in the Parent app - never in the child's.
      </p>
      <DiscoveryGrid
        candidates={visibleSuggestions}
        {allowedIds}
        onallow={allowCandidate}
        onremove={removeCandidate}
        onhide={hideCandidate}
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
    max-width: 1040px;
    margin: 0 auto;
    padding: 40px 20px 80px;
  }
  header {
    margin-bottom: 28px;
  }
  h1 {
    margin: 0;
    font-size: 28px;
    letter-spacing: -0.01em;
  }
  .tagline {
    margin: 6px 0 0;
    color: var(--ink-soft);
    font-style: italic;
  }
  .error {
    background: #fbeae8;
    color: var(--danger);
    border: 1px solid #f0cfca;
    border-radius: 10px;
    padding: 10px 14px;
  }
</style>
