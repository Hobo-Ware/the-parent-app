import { For, Match, Show, Switch } from 'solid-js';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { fadeIn } from '../lib/fadeIn';
import { createStableList } from '../lib/createStableList';
import { splitRequests } from '../lib/splitRequests';
import { TARGET_LABEL } from '../lib/targetLabel';
import { timeAgo } from '../lib/timeAgo';
import { transitionName } from '../lib/viewTransition';
import RequestCard from './RequestCard';
import VideoGridSkeleton from './VideoGridSkeleton';

export type RequestsState = 'loading' | 'ready' | 'failed';

export default function RequestsView(props: {
  requests: readonly AccessRequest[];
  state: RequestsState;
  nowMs: number;
  refreshing: boolean;
  busyIds: ReadonlySet<string>;
  undoIds: ReadonlySet<string>;
  onrefresh: () => void;
  onapprove: (request: AccessRequest) => void;
  ondeny: (request: AccessRequest) => void;
  onremove: (request: AccessRequest) => void;
  onundo: (request: AccessRequest) => void;
}) {
  const stable = createStableList(
    () => props.requests,
    (request) => request.id,
  );
  const split = () => splitRequests(stable());

  return (
    <>
      <div class="vhead">
        <h2 class="ytheading">Requests</h2>
        <button
          class="refresh"
          onClick={() => props.onrefresh()}
          disabled={props.state === 'loading' || props.refreshing}
          aria-busy={props.refreshing}
        >
          <svg
            classList={{ turning: props.refreshing }}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </svg>
          Refresh
        </button>
      </div>

      <Switch>
        <Match when={props.state === 'loading'}>
          <VideoGridSkeleton count={4} />
        </Match>
        <Match when={props.state === 'failed'}>
          <div class="empty-note reveal" role="alert">
            <p class="lead">Requests could not load</p>
            <p class="sub">Check your connection, then press Refresh.</p>
          </div>
        </Match>
        <Match when={split().pending.length === 0}>
          <div class="empty-note reveal">
            <p class="lead">Nothing is waiting for you</p>
            <p class="sub">
              When your child taps Ask to watch, it shows up here. Nothing plays until you approve
              it.
            </p>
          </div>
        </Match>
        <Match when={split().pending.length > 0}>
          <ul class="vgrid">
            <For each={split().pending}>
              {(request) => (
                <li style={{ 'view-transition-name': transitionName('req', request.id) }}>
                  <RequestCard
                    request={request}
                    nowMs={props.nowMs}
                    busy={props.busyIds.has(request.id)}
                    onapprove={() => props.onapprove(request)}
                    ondeny={() => props.ondeny(request)}
                  />
                </li>
              )}
            </For>
          </ul>
        </Match>
      </Switch>

      <Show when={props.state === 'ready' && split().history.length > 0}>
        <details class="history">
          <summary>
            History <span class="hcount">{split().history.length}</span>
          </summary>
          <ul class="hlist">
            <For each={split().history}>
              {(request) => (
                <li
                  class="hrow"
                  style={{ 'view-transition-name': transitionName('done', request.id) }}
                >
                  <div class="hthumb">
                    <Show
                      when={request.thumbnailUrl}
                      fallback={
                        <span class="avatar big" aria-hidden="true">
                          {request.title.slice(0, 1)}
                        </span>
                      }
                    >
                      {(src) => (
                        <img
                          ref={fadeIn}
                          src={src()}
                          alt=""
                          loading="lazy"
                          referrerpolicy="no-referrer"
                        />
                      )}
                    </Show>
                  </div>
                  <div class="htext">
                    <span class="htitle">{request.title}</span>
                    <span class="hmeta">
                      <span class="hstatus" classList={{ approved: request.status === 'approved' }}>
                        {request.status === 'approved' ? 'Approved' : 'Denied'}
                      </span>
                      <span class="dot" aria-hidden="true" />
                      {TARGET_LABEL[request.target]}
                      <span class="dot" aria-hidden="true" />
                      {timeAgo(request.decidedAtMs ?? request.createdAtMs, props.nowMs)}
                    </span>
                  </div>
                  <Switch>
                    <Match when={props.undoIds.has(request.id)}>
                      <button
                        disabled={props.busyIds.has(request.id)}
                        onClick={() => props.onundo(request)}
                      >
                        Undo
                      </button>
                    </Match>
                    <Match when={request.status === 'approved'}>
                      <button
                        class="danger"
                        disabled={props.busyIds.has(request.id)}
                        onClick={() => props.onremove(request)}
                      >
                        Remove
                      </button>
                    </Match>
                  </Switch>
                </li>
              )}
            </For>
          </ul>
        </details>
      </Show>
    </>
  );
}
