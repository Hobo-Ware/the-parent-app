import { createSignal, Match, onCleanup, onMount, Show, Switch } from 'solid-js';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { type PairingPayload } from '@the-parent-app/core/pairing';
import { type ParentLink } from '@the-parent-app/core/parentLink';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { type CuratorSession } from './lib/session';
import {
  adoptCode,
  adoptLink,
  bootCurator,
  createFamily,
  type BootResult,
} from './lib/bootCurator';
import { createCuratorStateStore, hasStoredCuratorState } from './lib/curatorStateStore';
import { createSyncClientForPage } from './lib/createSyncClientForPage';
import { createInviteCodeStore } from './lib/inviteCodeStore';
import { requestToEntry } from './lib/requestToEntry';
import { withViewTransition } from './lib/viewTransition';
import {
  addPasskey,
  passkeyErrorMessage,
  passkeysSupported,
  signInWithPasskey,
  type PasskeySignInResult,
} from './lib/passkeys';
import { type View } from './lib/views';
import TopBar from './components/TopBar';
import Sidebar from './components/Sidebar';
import EntryList from './components/EntryList';
import PairPanel from './components/PairPanel';
import ParentLinkPanel from './components/ParentLinkPanel';
import RequestsView, { type RequestsState } from './components/RequestsView';
import AddFromLink from './components/AddFromLink';
import SetupCard from './components/SetupCard';
import PasskeyOfferCard from './components/PasskeyOfferCard';
import ConfirmReplaceCard from './components/ConfirmReplaceCard';

type Phase =
  | { kind: 'loading' }
  | { kind: 'setup'; notice: string | null }
  | { kind: 'confirm-replace'; link: ParentLink }
  | { kind: 'offer-passkey'; session: CuratorSession; notice: string | null }
  | { kind: 'ready' };

const POLL_MS = 20_000;
const UNDO_MS = 8000;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function stripParentFragment() {
  if (location.hash.startsWith('#parent=')) {
    history.replaceState(null, '', location.pathname + location.search);
  }
}

const NO_IDS: ReadonlySet<string> = new Set();
const noop = () => {};

export default function App() {
  const client = createSyncClientForPage();
  const store = createCuratorStateStore();
  const inviteCodes = createInviteCodeStore();
  const returning = hasStoredCuratorState();
  const passkeySupport = passkeysSupported();

  const [phase, setPhase] = createSignal<Phase>({ kind: 'loading' });
  const [inviteRequired, setInviteRequired] = createSignal(false);
  const [canUsePasskeys, setCanUsePasskeys] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [session, setSession] = createSignal<CuratorSession | null>(null);
  const [entries, setEntries] = createSignal<readonly WhitelistEntry[]>([]);
  const [error, setError] = createSignal<string | null>(null);

  const [requests, setRequests] = createSignal<readonly AccessRequest[]>([]);
  const [requestsState, setRequestsState] = createSignal<RequestsState>('loading');
  const [refreshing, setRefreshing] = createSignal(false);
  const [busyIds, setBusyIds] = createSignal<ReadonlySet<string>>(new Set());
  const [undoIds, setUndoIds] = createSignal<ReadonlySet<string>>(new Set());
  const [nowMs, setNowMs] = createSignal(Date.now());

  const [view, setView] = createSignal<View>('requests');
  const [sidebarCollapsed, setSidebarCollapsed] = createSignal(false);

  const undoTimers = new Map<string, ReturnType<typeof setTimeout>>();
  let pollTimer: ReturnType<typeof setInterval> | null = null;

  const allowedIds = () => new Set(entries().map(entryId));
  const showProgress = () => busy() || busyIds().size > 0;
  const pendingCount = () => requests().filter((r) => r.status === 'pending').length;

  async function refreshRequests() {
    const current = session();
    if (!current) return;
    setRefreshing(true);
    try {
      const list = await current.listRequests();
      setRequests(list);
      setNowMs(Date.now());
      setRequestsState('ready');
    } catch (e) {
      if (requestsState() === 'loading') setRequestsState('failed');
      else setError(`Could not load requests. ${message(e)}`);
    } finally {
      setRefreshing(false);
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

  async function enter(ready: CuratorSession) {
    setSession(ready);
    setEntries(ready.entries());
    setPhase({ kind: 'ready' });
    inviteCodes.clear();
    await refreshRequests();
    startPolling();
  }

  async function apply(result: BootResult): Promise<void> {
    if (result.kind === 'ready') return enter(result.session);
    if (result.kind === 'confirm-replace') {
      setPhase({ kind: 'confirm-replace', link: result.link });
      return;
    }
    const [invite, passkeys] = await Promise.all([
      client.inviteRequired().catch(() => false),
      passkeySupport,
    ]);
    setInviteRequired(invite);
    setCanUsePasskeys(passkeys);
    setPhase({ kind: 'setup', notice: result.notice ?? null });
  }

  async function signInResult(result: PasskeySignInResult): Promise<void> {
    if (result.kind === 'signed-in')
      return apply(await adoptLink({ client, store, link: result.link }));
    setPhase({
      kind: 'setup',
      notice:
        result.kind === 'unsupported'
          ? 'This browser cannot open your family with a passkey yet. Use your parent link or recovery code.'
          : 'That passkey belongs to a different family or was replaced. Use your parent link or recovery code.',
    });
  }

  async function guarded(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  onMount(() => {
    document.addEventListener('visibilitychange', onVisibility);
    void passkeySupport.then(setCanUsePasskeys);
    const hash = location.hash;
    stripParentFragment();
    void guarded(async () => {
      try {
        await apply(await bootCurator({ client, store, hash }));
      } catch (e) {
        setPhase({ kind: 'setup', notice: `Could not reach the server. ${message(e)}` });
      }
    });
  });

  onCleanup(() => {
    if (pollTimer) clearInterval(pollTimer);
    undoTimers.forEach(clearTimeout);
    document.removeEventListener('visibilitychange', onVisibility);
  });

  const onCreate = (inviteCode: string) =>
    guarded(async () => {
      if (inviteCode) inviteCodes.save(inviteCode);
      const result = await createFamily({ client, store, inviteCode });
      if ('error' in result) {
        setPhase({ kind: 'setup', notice: result.error });
        return;
      }
      if (canUsePasskeys()) {
        setPhase({ kind: 'offer-passkey', session: result.session, notice: null });
        return;
      }
      await enter(result.session);
    });

  const onCreatePasskey = (ready: CuratorSession) =>
    guarded(async () => {
      try {
        const added = await addPasskey({ client, link: await ready.parentLink() });
        if (added === 'added') return enter(ready);
        setPhase({
          kind: 'offer-passkey',
          session: ready,
          notice:
            'This browser cannot lock your family with a passkey yet. Press Not now and save your recovery code from Pair device instead.',
        });
      } catch (e) {
        setPhase({ kind: 'offer-passkey', session: ready, notice: passkeyErrorMessage(e) });
      }
    });

  const onSignInWithPasskey = () =>
    guarded(async () => {
      try {
        await signInResult(await signInWithPasskey(client));
      } catch (e) {
        setPhase({ kind: 'setup', notice: passkeyErrorMessage(e) });
      }
    });

  const onRestore = (input: string) =>
    guarded(async () => apply(await adoptCode({ client, store, input })));

  const onConfirmReplace = (link: ParentLink) =>
    guarded(async () => apply(await adoptLink({ client, store, link })));

  const onKeepCurrent = () =>
    guarded(async () => apply(await bootCurator({ client, store, hash: '' })));

  function toggledSet(current: ReadonlySet<string>, id: string, on: boolean): ReadonlySet<string> {
    const next = new Set(current);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  }

  const markBusy = (id: string, on: boolean) =>
    setBusyIds((current) => toggledSet(current, id, on));

  function setUndo(id: string, on: boolean) {
    const timer = undoTimers.get(id);
    if (timer) clearTimeout(timer);
    undoTimers.delete(id);
    if (on)
      undoTimers.set(
        id,
        setTimeout(() => setUndo(id, false), UNDO_MS),
      );
    setUndoIds((current) => toggledSet(current, id, on));
  }

  async function withRequest(request: AccessRequest, task: (s: CuratorSession) => Promise<void>) {
    const current = session();
    if (!current) return;
    markBusy(request.id, true);
    setError(null);
    try {
      await task(current);
      setEntries(current.entries());
    } catch (e) {
      setError(message(e));
    } finally {
      markBusy(request.id, false);
    }
  }

  function replaceRequest(updated: AccessRequest) {
    withViewTransition(() => {
      setRequests((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      setNowMs(Date.now());
    });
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
    const current = session();
    if (!current) return;
    setError(null);
    try {
      await current.add(entry);
      withViewTransition(() => setEntries(current.entries()));
    } catch (e) {
      setError(message(e));
      throw e;
    }
  }

  async function removeId(id: string) {
    const current = session();
    if (!current) return;
    await current.remove(id);
    withViewTransition(() => setEntries(current.entries()));
  }

  const pair = (): Promise<PairingPayload | null> => session()?.pair() ?? Promise.resolve(null);
  const parentLink = (): Promise<ParentLink> => {
    const current = session();
    if (!current) return Promise.reject(new Error('no family yet'));
    return current.parentLink();
  };
  const lookup = (url: string) => session()?.lookup(url) ?? Promise.resolve(null);
  const addPasskeyHere = async (): Promise<string> => {
    try {
      const added = await addPasskey({ client, link: await parentLink() });
      return added === 'added'
        ? 'Passkey added. Use Sign in with passkey on another device.'
        : 'This browser cannot lock your family with a passkey yet. Save your recovery code instead.';
    } catch (e) {
      return passkeyErrorMessage(e);
    }
  };

  const toggleSidebar = () => setSidebarCollapsed((collapsed) => !collapsed);
  const showsShell = () => phase().kind === 'ready' || (phase().kind === 'loading' && returning);

  const setupPhase = () => {
    const current = phase();
    return current.kind === 'setup' ? current : null;
  };
  const offerPhase = () => {
    const current = phase();
    return current.kind === 'offer-passkey' ? current : null;
  };
  const replacePhase = () => {
    const current = phase();
    return current.kind === 'confirm-replace' ? current : null;
  };

  return (
    <>
      <div
        class="top-progress"
        classList={{ on: showProgress() }}
        role="progressbar"
        aria-label="Working"
        aria-hidden={!showProgress()}
      />

      <TopBar expanded={!sidebarCollapsed()} ontoggle={showsShell() ? toggleSidebar : undefined} />

      <Show when={error()}>
        <p class="error" role="alert">
          {error()}
        </p>
      </Show>

      <Switch>
        <Match when={phase().kind === 'loading'}>
          <p class="visually-hidden" aria-live="polite">
            Loading your family
          </p>
          <Show when={returning}>
            <div class="ytbody" aria-hidden="true">
              <Sidebar
                view="requests"
                collapsed={sidebarCollapsed()}
                pendingCount={0}
                allowedCount={0}
                onnavigate={noop}
              />
              <main class="ytmain">
                <RequestsView
                  requests={[]}
                  state="loading"
                  nowMs={nowMs()}
                  refreshing={false}
                  busyIds={NO_IDS}
                  undoIds={NO_IDS}
                  onrefresh={noop}
                  onapprove={noop}
                  ondeny={noop}
                  onremove={noop}
                  onundo={noop}
                />
              </main>
            </div>
          </Show>
        </Match>
        <Match when={setupPhase()}>
          {(current) => (
            <SetupCard
              initialCode={inviteCodes.load()}
              inviteRequired={inviteRequired()}
              canUsePasskeys={canUsePasskeys()}
              notice={current().notice}
              busy={busy()}
              oncreate={onCreate}
              onrestore={onRestore}
              onpasskey={onSignInWithPasskey}
            />
          )}
        </Match>
        <Match when={offerPhase()}>
          {(current) => (
            <PasskeyOfferCard
              busy={busy()}
              notice={current().notice}
              oncreate={() => onCreatePasskey(current().session)}
              onskip={() => void enter(current().session)}
            />
          )}
        </Match>
        <Match when={replacePhase()}>
          {(current) => (
            <ConfirmReplaceCard
              busy={busy()}
              onconfirm={() => onConfirmReplace(current().link)}
              oncancel={onKeepCurrent}
            />
          )}
        </Match>
        <Match when={phase().kind === 'ready'}>
          <div class="ytbody">
            <Sidebar
              view={view()}
              collapsed={sidebarCollapsed()}
              pendingCount={pendingCount()}
              allowedCount={entries().length}
              onnavigate={setView}
            />

            <main class="ytmain">
              <Switch>
                <Match when={view() === 'requests'}>
                  <div class="ytview">
                    <RequestsView
                      requests={requests()}
                      state={requestsState()}
                      nowMs={nowMs()}
                      refreshing={refreshing()}
                      busyIds={busyIds()}
                      undoIds={undoIds()}
                      onrefresh={refreshRequests}
                      onapprove={approve}
                      ondeny={deny}
                      onremove={removeApproved}
                      onundo={undoRemove}
                    />
                  </div>
                </Match>
                <Match when={view() === 'allowed'}>
                  <div class="ytview">
                    <h2 class="ytheading">Allowed</h2>
                    <AddFromLink lookup={lookup} allowedIds={allowedIds()} onallow={addEntry} />
                    <EntryList entries={entries()} nowMs={nowMs()} onremove={removeId} />
                  </div>
                </Match>
                <Match when={view() === 'pair'}>
                  <div class="ytview">
                    <h2 class="ytheading">Pair a child device</h2>
                    <PairPanel pair={pair} />
                    <ParentLinkPanel
                      parentLink={parentLink}
                      canUsePasskeys={canUsePasskeys()}
                      onaddpasskey={addPasskeyHere}
                    />
                  </div>
                </Match>
              </Switch>
            </main>
          </div>
        </Match>
      </Switch>
    </>
  );
}
