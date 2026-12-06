<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
  import { type PairingPayload } from '@the-parent-app/core/pairing';
  import { type ParentLink } from '@the-parent-app/core/parentLink';
  import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
  import { BLOCK_LISTS } from '@the-parent-app/packs/blockLists';
  import { STARTER_PACKS, type StarterChannel } from '@the-parent-app/packs/starterPacks';
  import { blockedRequests } from './lib/blockedRequests';
  import { createBlockListStore } from './lib/blockListStore';
  import { starterEntry } from './lib/starterEntry';
  import { browserPush } from './lib/browserPush';
  import { type InstallApp } from './lib/installApp';
  import { createPushController, type PushController } from './lib/pushNotifications';
  import { type CuratorSession } from './lib/session';
  import { adoptCode, adoptLink, bootCurator, createFamily, type BootResult } from './lib/bootCurator';
  import { createCuratorStateStore, hasStoredCuratorState } from './lib/curatorStateStore';
  import { createSyncClientForPage } from './lib/createSyncClientForPage';
  import { createInviteCodeStore } from './lib/inviteCodeStore';
  import { localTextStorage } from './lib/localTextStorage';
  import { requestToEntry } from './lib/requestToEntry';
  import { withMember } from './lib/withMember';
  import { hobopassSignInUrl } from './lib/hobopassSignInUrl';
  import { hobopassSignOutUrl } from './lib/hobopassSignOutUrl';
  import {
    openFamilyFromAccount,
    passkeyErrorMessage,
    passkeysSupported,
    saveFamilyToAccount,
    type OpenFamilyResult,
  } from './lib/passkeys';
  import TopBar from './components/TopBar.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import { viewFromPath, viewPath, type View } from './lib/views';
  import {
    lookUpMissingThumbnails,
    readThumbnails,
    type ThumbnailMap,
  } from './lib/lookedUpThumbnails';
  import { parseWorkerMessage, WORKER_MESSAGE } from './lib/workerMessage';
  import EntryList from './components/EntryList.svelte';
  import PairPanel from './components/PairPanel.svelte';
  import ParentLinkPanel from './components/ParentLinkPanel.svelte';
  import DevicesPanel, { type DevicesState } from './components/DevicesPanel.svelte';
  import RequestsView from './components/RequestsView.svelte';
  import AddFromLink from './components/AddFromLink.svelte';
  import SetupCard from './components/SetupCard.svelte';
  import PasskeyOfferCard from './components/PasskeyOfferCard.svelte';
  import ConfirmReplaceCard from './components/ConfirmReplaceCard.svelte';
  import WatchTimeCard, { type WatchTimeState } from './components/WatchTimeCard.svelte';
  import PackagesView from './components/PackagesView.svelte';
  import KidsAppGuide from './components/KidsAppGuide.svelte';

  let { installApp }: { installApp: InstallApp } = $props();

  const OFFICIAL_KIDS_APK_URL = 'https://github.com/Hobo-Ware/the-parent-app/releases/latest/download/kids.apk';
  const kidsApkUrl = (import.meta.env.VITE_KIDS_APK_URL ?? OFFICIAL_KIDS_APK_URL) || undefined;

  const client = createSyncClientForPage();
  const store = createCuratorStateStore();
  const inviteCodes = createInviteCodeStore();

  type Phase =
    | { kind: 'loading' }
    | { kind: 'setup'; notice: string | null }
    | { kind: 'confirm-replace'; link: ParentLink }
    | { kind: 'offer-passkey'; session: CuratorSession; notice: string | null }
    | { kind: 'ready' };

  let phase = $state<Phase>({ kind: 'loading' });
  let inviteRequired = $state(false);
  let signedIn = $state(false);
  let busy = $state(false);
  let session = $state<CuratorSession | null>(null);
  let push = $state<PushController | null>(null);
  let entries = $state<readonly WhitelistEntry[]>([]);
  let error = $state<string | null>(null);

  let requests = $state<readonly AccessRequest[]>([]);
  let requestsState = $state<'loading' | 'ready' | 'failed'>('loading');
  let refreshing = $state(false);
  let busyIds = $state<ReadonlySet<string>>(new Set());
  let undoIds = $state<ReadonlySet<string>>(new Set());
  let nowMs = $state(Date.now());

  let view = $state<View>(viewFromPath(location.pathname, import.meta.env.BASE_URL));

  function navigate(next: View) {
    view = next;
    const path = viewPath(next, import.meta.env.BASE_URL);
    if (location.pathname !== path) history.pushState(null, '', path);
  }

  const onPopState = () => (view = viewFromPath(location.pathname, import.meta.env.BASE_URL));

  const thumbnailStorage = localTextStorage('tpa-thumbnails');
  let thumbnails = $state<ThumbnailMap>(readThumbnails(thumbnailStorage));

  function rememberThumbnails(found: ThumbnailMap) {
    thumbnails = { ...thumbnails, ...found };
    thumbnailStorage.write(JSON.stringify(thumbnails));
  }
  let watchTime = $state<WatchTimeState>({ kind: 'loading' });
  let devices = $state<DevicesState>({ kind: 'loading' });

  const blockListStore = createBlockListStore({
    storage: localTextStorage('tpa-block-lists'),
    knownIds: BLOCK_LISTS.map((list) => list.id),
  });
  let activeBlockIds = $state<ReadonlySet<string>>(blockListStore.load());
  const declining = new Set<string>();
  const lookedUp = new Set<string>();
  let sidebarCollapsed = $state(false);

  const POLL_MS = 20_000;
  const UNDO_MS = 8000;
  const DEVICES_REFRESH_MS = 15_000;
  const undoTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let pollTimer: ReturnType<typeof setInterval> | null = null;

  const returning = hasStoredCuratorState();
  const canUsePasskeys = passkeysSupported();

  let allowedIds = $derived(new Set(entries.map(entryId)));
  let showProgress = $derived(busy || busyIds.size > 0);
  let pendingCount = $derived(requests.filter((r) => r.status === 'pending').length);

  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  async function refreshRequests() {
    if (!session || refreshing) return;
    refreshing = true;
    try {
      requests = await session.listRequests();
      nowMs = Date.now();
      requestsState = 'ready';
      void declineBlocked();
    } catch (e) {
      if (requestsState === 'loading') requestsState = 'failed';
      else error = `Could not load requests. ${message(e)}`;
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

  const onFocus = () => void refreshRequests();

  function onWorkerMessage(event: MessageEvent) {
    const type = parseWorkerMessage(event.data);
    if (!type || !session) return;
    if (type === WORKER_MESSAGE.showRequests) navigate('requests');
    void refreshRequests();
  }

  function stripParentFragment() {
    if (location.hash.startsWith('#parent=')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  async function enter(ready: CuratorSession) {
    session = ready;
    push = createPushController({ browser: browserPush, server: ready });
    entries = ready.entries();
    phase = { kind: 'ready' };
    inviteCodes.clear();
    await refreshRequests();
    startPolling();
  }

  async function claimQuietly(ready: CuratorSession) {
    try {
      await client.claimFamily(await ready.parentLink());
    } catch {
      return;
    }
  }

  async function apply(result: BootResult) {
    if (result.kind === 'ready') {
      if (signedIn) void claimQuietly(result.session);
      return enter(result.session);
    }
    if (result.kind === 'confirm-replace') {
      phase = { kind: 'confirm-replace', link: result.link };
      return;
    }
    inviteRequired = await client.inviteRequired().catch(() => false);
    phase = { kind: 'setup', notice: result.notice ?? null };
  }

  const UNLOCK_NOTICE = {
    'no-vaults':
      'No family is saved to your account yet. Open it on the device that has it and press Save to my account, or use your parent link or recovery code.',
    unsupported:
      'This browser cannot open your family with a passkey yet. Use your parent link or recovery code.',
    failed:
      'That passkey could not open your family. Use your parent link or recovery code.',
  } as const;

  async function unlockResult(result: OpenFamilyResult): Promise<void> {
    if (result.kind === 'unlocked') return apply(await adoptLink({ client, store, link: result.link }));
    phase = { kind: 'setup', notice: UNLOCK_NOTICE[result.kind] };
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
    window.addEventListener('focus', onFocus);
    window.addEventListener('popstate', onPopState);
    navigator.serviceWorker?.addEventListener('message', onWorkerMessage);
    const hash = location.hash;
    stripParentFragment();
    void guarded(async () => {
      signedIn = await client.signedIn();
      try {
        await apply(await bootCurator({ client, store, hash }));
      } catch (e) {
        phase = { kind: 'setup', notice: `Could not reach the server. ${message(e)}` };
      }
    });
  });

  onDestroy(() => {
    if (pollTimer) clearInterval(pollTimer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('popstate', onPopState);
    navigator.serviceWorker?.removeEventListener('message', onWorkerMessage);
  });

  const onCreate = (inviteCode: string) =>
    guarded(async () => {
      if (inviteCode) inviteCodes.save(inviteCode);
      const result = await createFamily({ client, store, inviteCode });
      if ('error' in result) {
        phase = { kind: 'setup', notice: result.error };
        return;
      }
      if (signedIn && canUsePasskeys) {
        phase = { kind: 'offer-passkey', session: result.session, notice: null };
        return;
      }
      await enter(result.session);
    });

  const onCreatePasskey = (ready: CuratorSession) =>
    guarded(async () => {
      try {
        const saved = await saveFamilyToAccount({ client, link: await ready.parentLink() });
        if (saved === 'saved') return enter(ready);
        phase = {
          kind: 'offer-passkey',
          session: ready,
          notice:
            'This browser cannot lock your family with a passkey yet. Press Not now and save your recovery code from Pair device instead.',
        };
      } catch (e) {
        phase = { kind: 'offer-passkey', session: ready, notice: passkeyErrorMessage(e) };
      }
    });

  const onUnlockWithPasskey = () =>
    guarded(async () => {
      try {
        await unlockResult(await openFamilyFromAccount({ client }));
      } catch (e) {
        phase = { kind: 'setup', notice: passkeyErrorMessage(e) };
      }
    });

  const appUrl = () => new URL(import.meta.env.BASE_URL, location.origin).href;

  const onSignIn = () => location.assign(hobopassSignInUrl(appUrl()));

  const onSignOut = () => location.assign(hobopassSignOutUrl(appUrl()));

  const onRestore = (input: string) =>
    guarded(async () => apply(await adoptCode({ client, store, input })));

  const onConfirmReplace = (link: ParentLink) =>
    guarded(async () => apply(await adoptLink({ client, store, link })));

  const onKeepCurrent = () =>
    guarded(async () => apply(await bootCurator({ client, store, hash: '' })));

  function markBusy(id: string, on: boolean) {
    busyIds = withMember(busyIds, id, on);
  }

  function setUndo(id: string, on: boolean) {
    const timer = undoTimers.get(id);
    if (timer) clearTimeout(timer);
    undoTimers.delete(id);
    if (on) undoTimers.set(id, setTimeout(() => setUndo(id, false), UNDO_MS));
    undoIds = withMember(undoIds, id, on);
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

  async function declineBlocked() {
    if (!session) return;
    const current = session;
    const lists = BLOCK_LISTS.filter((list) => activeBlockIds.has(list.id));
    const found = blockedRequests({ requests, lists }).filter((r) => !declining.has(r.id));
    for (const request of found) {
      declining.add(request.id);
      try {
        replaceRequest(await current.decideRequest(request.id, 'denied'));
      } catch {
        // tried again on the next refresh
      } finally {
        declining.delete(request.id);
      }
    }
  }

  function setBlockList(id: string, on: boolean) {
    activeBlockIds = withMember(activeBlockIds, id, on);
    blockListStore.save(activeBlockIds);
    if (on) void declineBlocked();
  }

  async function addStarterChannels(packId: string, channels: readonly StarterChannel[]) {
    if (!session) return;
    const current = session;
    markBusy(packId, true);
    error = null;
    try {
      const added = channels.map((channel) => starterEntry(channel, Date.now()));
      await current.addMany(added);
      entries = current.entries();
      const avatars = Object.fromEntries(
        channels.map((channel) => [entryId(starterEntry(channel, 0)), channel.avatarUrl]),
      );
      Object.keys(avatars).forEach((id) => lookedUp.add(id));
      rememberThumbnails(avatars);
    } catch (e) {
      error = message(e);
    } finally {
      markBusy(packId, false);
    }
  }

  async function removeStarterChannel(packId: string, channel: StarterChannel) {
    if (!session) return;
    const current = session;
    markBusy(packId, true);
    error = null;
    try {
      await current.remove(entryId(starterEntry(channel, 0)));
      entries = current.entries();
    } catch (e) {
      error = message(e);
    } finally {
      markBusy(packId, false);
    }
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
  }

  const pair = (): Promise<PairingPayload | null> =>
    session ? session.pair() : Promise.resolve(null);
  const parentLink = (): Promise<ParentLink> => {
    if (!session) return Promise.reject(new Error('no family yet'));
    return session.parentLink();
  };
  const lookup = (url: string) => (session ? session.lookup(url) : Promise.resolve(null));

  async function loadDevices(current: CuratorSession) {
    try {
      devices = { kind: 'ready', devices: await current.devices() };
    } catch {
      if (devices.kind !== 'ready') devices = { kind: 'failed' };
    }
  }

  async function disconnectDevice(id: string): Promise<boolean> {
    if (!session) return false;
    try {
      await session.disconnectDevice(id);
      if (devices.kind === 'ready') devices = { kind: 'ready', devices: devices.devices.filter((d) => d.id !== id) };
      return true;
    } catch {
      return false;
    }
  }

  $effect(() => {
    if (view !== 'pair' || !session) return;
    const current = session;
    untrack(() => {
      if (devices.kind !== 'ready') devices = { kind: 'loading' };
    });
    void loadDevices(current);
    const timer = setInterval(() => void loadDevices(current), DEVICES_REFRESH_MS);
    return () => clearInterval(timer);
  });

  $effect(() => {
    if (view !== 'allowed' || !session) return;
    const current = session;
    untrack(() => {
      if (watchTime.kind !== 'ready') watchTime = { kind: 'loading' };
    });
    current.watchTime().then(
      (data) => (watchTime = { kind: 'ready', data }),
      () => (watchTime = { kind: 'failed' }),
    );
  });

  $effect(() => {
    if (view !== 'allowed' || !session) return;
    const pending = entries.filter((entry) => !lookedUp.has(entryId(entry)));
    if (pending.length === 0) return;
    pending.forEach((entry) => lookedUp.add(entryId(entry)));
    const known = untrack(() => thumbnails);
    void lookUpMissingThumbnails({ entries: pending, known, lookup }).then((found) => {
      if (Object.keys(found).length === 0) return;
      rememberThumbnails(found);
    });
  });
  const saveToAccount = async (): Promise<string> => {
    try {
      const saved = await saveFamilyToAccount({ client, link: await parentLink() });
      return saved === 'saved'
        ? 'Saved to your account. Sign in and use your passkey on another device to open this family.'
        : 'This browser cannot lock your family with a passkey yet. Save your recovery code instead.';
    } catch (e) {
      return passkeyErrorMessage(e);
    }
  };
</script>

{#if showProgress}
  <div class="top-progress" role="progressbar" aria-label="Working" out:fade={{ duration: 260 }}></div>
{/if}

<TopBar
  {installApp}
  {push}
  expanded={!sidebarCollapsed}
  ontoggle={phase.kind === 'ready' || (phase.kind === 'loading' && returning)
    ? () => (sidebarCollapsed = !sidebarCollapsed)
    : undefined}
/>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

{#if phase.kind === 'loading'}
  <p class="visually-hidden" aria-live="polite">Loading your family</p>
  {#if returning}
    <div class="ytbody" aria-hidden="true">
      <Sidebar {view} collapsed={sidebarCollapsed} pendingCount={0} allowedCount={0} onnavigate={() => {}} />
      <main class="ytmain">
        <RequestsView
          requests={[]}
          state="loading"
          {nowMs}
          refreshing={false}
          busyIds={new Set()}
          undoIds={new Set()}
          onrefresh={() => {}}
          onapprove={() => {}}
          ondeny={() => {}}
          onremove={() => {}}
          onundo={() => {}}
        />
      </main>
    </div>
  {/if}
{:else if phase.kind === 'setup'}
  <SetupCard
    initialCode={inviteCodes.load()}
    {inviteRequired}
    {signedIn}
    {canUsePasskeys}
    notice={phase.notice}
    {busy}
    oncreate={onCreate}
    onrestore={onRestore}
    onsignin={onSignIn}
    onpasskey={onUnlockWithPasskey}
  />
{:else if phase.kind === 'offer-passkey'}
  {@const offered = phase.session}
  <PasskeyOfferCard
    {busy}
    notice={phase.notice}
    oncreate={() => onCreatePasskey(offered)}
    onskip={() => enter(offered)}
  />
{:else if phase.kind === 'confirm-replace'}
  {@const link = phase.link}
  <ConfirmReplaceCard {busy} onconfirm={() => onConfirmReplace(link)} oncancel={onKeepCurrent} />
{:else}
  <div class="ytbody">
    <Sidebar
      {view}
      collapsed={sidebarCollapsed}
      {pendingCount}
      allowedCount={entries.length}
      onnavigate={navigate}
    />

    <main class="ytmain">
      {#key view}
        <div class="ytview" in:fade={{ duration: 140 }}>
          {#if view === 'requests'}
            <RequestsView
              {requests}
              state={requestsState}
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
          {:else if view === 'allowed'}
            <div class="vhead"><h2 class="ytheading">Allowed</h2></div>
            <WatchTimeCard state={watchTime} {thumbnails} />
            <AddFromLink {lookup} {allowedIds} onallow={addEntry} />
            <EntryList {entries} {thumbnails} {nowMs} onremove={removeId} onbrowse={() => navigate('packages')} />
          {:else if view === 'packages'}
            <PackagesView
              packs={STARTER_PACKS}
              blockLists={BLOCK_LISTS}
              {allowedIds}
              {activeBlockIds}
              {busyIds}
              onadd={addStarterChannels}
              onremove={removeStarterChannel}
              onblock={setBlockList}
            />
          {:else}
            <div class="vhead"><h2 class="ytheading">Pair a child device</h2></div>
            <KidsAppGuide apkUrl={kidsApkUrl} />
            <PairPanel {pair} />
            <DevicesPanel list={devices} {nowMs} ondisconnect={disconnectDevice} />
            <ParentLinkPanel
              {parentLink}
              canSaveToAccount={signedIn && canUsePasskeys}
              onsavetoaccount={saveToAccount}
              {signedIn}
              onsignin={onSignIn}
              onsignout={onSignOut}
            />
          {/if}
        </div>
      {/key}
    </main>
  </div>
{/if}
