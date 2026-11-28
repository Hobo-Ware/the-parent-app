<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { type PairingPayload } from '@the-parent-app/core/pairing';
  import { type ParentLink } from '@the-parent-app/core/parentLink';
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import {
    candidateToEntry,
    discoverSuggestions,
    type Candidate,
  } from '@the-parent-app/youtube-curator/discover';
  import { suggest } from '@the-parent-app/suggestions/suggest';
  import { type CuratorSession } from './lib/session';
  import { adoptCode, adoptLink, bootCurator, createFamily, type BootResult } from './lib/bootCurator';
  import { createCuratorStateStore } from './lib/curatorStateStore';
  import { createDemoClient } from './lib/demoClient';
  import { createInviteCodeStore } from './lib/inviteCodeStore';
  import { isDemoMode } from './lib/isDemoMode';
  import { requestToEntry } from './lib/requestToEntry';
  import TopBar from './components/TopBar.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import { type View } from './lib/views';
  import CategoryChips from './components/CategoryChips.svelte';
  import DiscoveryGrid from './components/DiscoveryGrid.svelte';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';
  import ParentLinkPanel from './components/ParentLinkPanel.svelte';
  import RequestsView from './components/RequestsView.svelte';
  import AddFromLink from './components/AddFromLink.svelte';
  import SetupCard from './components/SetupCard.svelte';
  import ConfirmReplaceCard from './components/ConfirmReplaceCard.svelte';

  const demo = isDemoMode();
  const client = createDemoClient();
  const store = createCuratorStateStore();
  const inviteCodes = createInviteCodeStore();

  type Phase =
    | { kind: 'loading' }
    | { kind: 'setup'; notice: string | null }
    | { kind: 'confirm-replace'; link: ParentLink }
    | { kind: 'ready' };

  let phase = $state<Phase>({ kind: 'loading' });
  let busy = $state(false);
  let session = $state<CuratorSession | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let pool = $state<readonly Candidate[]>([]);
  let ranked = $state<readonly Candidate[]>([]);
  let hidden = $state<Set<string>>(new Set());
  let leaving = $state<Set<string>>(new Set());
  let error = $state<string | null>(null);

  let requests = $state<readonly AccessRequest[]>([]);
  let refreshing = $state(false);
  let busyIds = $state<ReadonlySet<string>>(new Set());
  let undoIds = $state<ReadonlySet<string>>(new Set());
  let nowMs = $state(Date.now());

  let view = $state<View>('requests');
  let query = $state('');
  let category = $state('All');
  let sidebarCollapsed = $state(false);

  const TTL_MS = 1650;
  const POLL_MS = 20_000;
  const UNDO_MS = 8000;
  const pending = new Map<string, ReturnType<typeof setTimeout>>();
  const undoTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let pollTimer: ReturnType<typeof setInterval> | null = null;

  let allowedIds = $derived(new Set(entries.map(entryId)));
  let pendingCount = $derived(requests.filter((r) => r.status === 'pending').length);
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

  async function refreshRequests() {
    if (!session) return;
    refreshing = true;
    try {
      requests = await session.listRequests();
      nowMs = Date.now();
    } catch (e) {
      error = `Could not load requests. ${message(e)}`;
    } finally {
      refreshing = false;
    }
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshRequests();
    }, POLL_MS);
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') void refreshRequests();
  }

  function stripParentFragment() {
    if (location.hash.startsWith('#parent=')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  async function enter(ready: CuratorSession) {
    session = ready;
    entries = ready.entries();
    phase = { kind: 'ready' };
    inviteCodes.clear();
    if (demo) {
      pool = await discoverSuggestions();
      await refreshSuggestions();
    }
    await refreshRequests();
    startPolling();
  }

  async function apply(result: BootResult) {
    if (result.kind === 'ready') return enter(result.session);
    phase =
      result.kind === 'setup'
        ? { kind: 'setup', notice: result.notice ?? null }
        : { kind: 'confirm-replace', link: result.link };
  }

  async function guarded(task: () => Promise<void>) {
    busy = true;
    error = null;
    try {
      await task();
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }

  onMount(() => {
    document.addEventListener('visibilitychange', onVisibility);
    const hash = location.hash;
    stripParentFragment();
    void guarded(async () => {
      try {
        await apply(await bootCurator({ client, store, hash, demo }));
      } catch (e) {
        phase = { kind: 'setup', notice: `Could not reach the server. ${message(e)}` };
      }
    });
  });

  onDestroy(() => {
    if (pollTimer) clearInterval(pollTimer);
    document.removeEventListener('visibilitychange', onVisibility);
  });

  const onCreate = (inviteCode: string) =>
    guarded(async () => {
      inviteCodes.save(inviteCode);
      const result = await createFamily({ client, store, inviteCode });
      if ('error' in result) {
        phase = { kind: 'setup', notice: result.error };
        return;
      }
      await enter(result.session);
    });

  const onRestore = (input: string) =>
    guarded(async () => apply(await adoptCode({ client, store, input })));

  const onConfirmReplace = (link: ParentLink) =>
    guarded(async () => apply(await adoptLink({ client, store, link })));

  const onKeepCurrent = () =>
    guarded(async () => apply(await bootCurator({ client, store, hash: '', demo })));

  function markBusy(id: string, on: boolean) {
    const next = new Set(busyIds);
    if (on) next.add(id);
    else next.delete(id);
    busyIds = next;
  }

  function setUndo(id: string, on: boolean) {
    const timer = undoTimers.get(id);
    if (timer) clearTimeout(timer);
    undoTimers.delete(id);
    const next = new Set(undoIds);
    if (on) {
      next.add(id);
      undoTimers.set(id, setTimeout(() => setUndo(id, false), UNDO_MS));
    } else {
      next.delete(id);
    }
    undoIds = next;
  }

  async function withRequest(request: AccessRequest, task: (s: CuratorSession) => Promise<void>) {
    if (!session) return;
    const current = session;
    markBusy(request.id, true);
    error = null;
    try {
      await task(current);
      entries = current.entries();
    } catch (e) {
      error = message(e);
    } finally {
      markBusy(request.id, false);
    }
  }

  function replaceRequest(updated: AccessRequest) {
    requests = requests.map((r) => (r.id === updated.id ? updated : r));
    nowMs = Date.now();
  }

  const approve = (request: AccessRequest) =>
    withRequest(request, async (s) => {
      await s.add(requestToEntry(request, Date.now()));
      replaceRequest(await s.decideRequest(request.id, 'approved'));
    });

  const deny = (request: AccessRequest) =>
    withRequest(request, async (s) => replaceRequest(await s.decideRequest(request.id, 'denied')));

  const removeApproved = (request: AccessRequest) =>
    withRequest(request, async (s) => {
      await s.remove(entryId(requestToEntry(request, 0)));
      replaceRequest(await s.decideRequest(request.id, 'denied'));
      setUndo(request.id, true);
    });

  const undoRemove = (request: AccessRequest) =>
    withRequest(request, async (s) => {
      await s.add(requestToEntry(request, Date.now()));
      replaceRequest(await s.decideRequest(request.id, 'approved'));
      setUndo(request.id, false);
    });

  async function addEntry(entry: WhitelistEntry) {
    if (!session) return;
    error = null;
    try {
      await session.add(entry);
      entries = session.entries();
    } catch (e) {
      error = message(e);
      throw e;
    }
  }

  async function removeId(id: string) {
    if (!session) return;
    await session.remove(id);
    entries = session.entries();
    if (demo) await refreshSuggestions();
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
  const parentLink = (): Promise<ParentLink> => {
    if (!session) return Promise.reject(new Error('no family yet'));
    return session.parentLink();
  };
  const lookup = (url: string) => (session ? session.lookup(url) : Promise.resolve(null));
</script>

<TopBar
  {query}
  showSearch={demo && view === 'discover'}
  onsearch={(v) => (query = v)}
  ontoggle={() => (sidebarCollapsed = !sidebarCollapsed)}
/>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

{#if phase.kind === 'loading'}
  <p class="sub loading" aria-live="polite">Loading your family…</p>
{:else if phase.kind === 'setup'}
  <SetupCard
    initialCode={inviteCodes.load()}
    notice={phase.notice}
    {busy}
    oncreate={onCreate}
    onrestore={onRestore}
  />
{:else if phase.kind === 'confirm-replace'}
  {@const link = phase.link}
  <ConfirmReplaceCard {busy} onconfirm={() => onConfirmReplace(link)} oncancel={onKeepCurrent} />
{:else}
  <div class="ytbody">
    <Sidebar
      {view}
      collapsed={sidebarCollapsed}
      showDiscover={demo}
      {pendingCount}
      allowedCount={entries.length}
      onnavigate={(v) => (view = v)}
    />

    <main class="ytmain">
      {#key view}
        <div class="ytview" in:fade={{ duration: 140 }}>
          {#if view === 'requests'}
            <RequestsView
              {requests}
              {nowMs}
              {refreshing}
              {busyIds}
              {undoIds}
              onrefresh={refreshRequests}
              onapprove={approve}
              ondeny={deny}
              onremove={removeApproved}
              onundo={undoRemove}
            />
          {:else if view === 'discover' && demo}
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
            <AddFromLink {lookup} {allowedIds} onallow={addEntry} />
            <EntryList {entries} onremove={removeId} />
          {:else}
            <h2 class="ytheading">Pair a child device</h2>
            <PairPanel {pair} />
            <ParentLinkPanel {parentLink} />
          {/if}
        </div>
      {/key}
    </main>
  </div>
{/if}
