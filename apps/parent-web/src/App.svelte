<script lang="ts">
  import { onMount } from 'svelte';
  import { type WhitelistEntry } from '@the-parent-app/core/entry';
  import { type PairResponse } from '@the-parent-app/sync-protocol/messages';
  import { createCuratorSession, type CuratorSession } from './lib/session';
  import { createDemoClient } from './lib/demoClient';
  import AddEntryForm from './components/AddEntryForm.svelte';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';

  let session = $state<CuratorSession | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let busy = $state(false);
  let error = $state<string | null>(null);

  onMount(async () => {
    try {
      session = await createCuratorSession({ client: createDemoClient() });
      entries = session.entries();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  });

  async function addEntry(entry: WhitelistEntry) {
    if (!session) return;
    busy = true;
    error = null;
    try {
      await session.add(entry);
      entries = session.entries();
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function removeEntry(id: string) {
    if (!session) return;
    busy = true;
    try {
      await session.remove(id);
      entries = session.entries();
    } finally {
      busy = false;
    }
  }

  function pair(): Promise<PairResponse | null> {
    return session ? session.pair() : Promise.resolve(null);
  }
</script>

<main>
  <header>
    <h1>The Parent App</h1>
    <p class="tagline">You can't filter the whole world. You can build one good room in it.</p>
  </header>

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  <section class="panel">
    <h2>Allow something new</h2>
    <AddEntryForm {busy} onadd={addEntry} />
  </section>

  <section class="panel">
    <div class="panel-head">
      <h2>Allowed</h2>
      <span class="count">{entries.length}</span>
    </div>
    <EntryList {entries} onremove={removeEntry} />
  </section>

  <PairPanel {pair} />
</main>

<style>
  main {
    max-width: 880px;
    margin: 0 auto;
    padding: 40px 20px 80px;
  }
  header {
    margin-bottom: 32px;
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
  .panel {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 22px;
    margin-bottom: 22px;
  }
  .panel-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
  }
  h2 {
    font-size: 16px;
    margin: 0 0 16px;
  }
  .panel-head h2 {
    margin: 0;
  }
  .count {
    font-size: 12px;
    color: var(--accent);
    background: var(--accent-soft);
    border-radius: 999px;
    padding: 2px 9px;
  }
  .error {
    background: #fbeae8;
    color: var(--danger);
    border: 1px solid #f0cfca;
    border-radius: 10px;
    padding: 10px 14px;
  }
</style>
