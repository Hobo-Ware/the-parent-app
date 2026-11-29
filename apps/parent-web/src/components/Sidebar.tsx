import { For, Show } from 'solid-js';
import { type View } from '../lib/views';

const ITEMS: ReadonlyArray<{
  id: View;
  label: string;
  short: string;
  icon: string;
  filled: string;
}> = [
  {
    id: 'requests',
    label: 'Requests',
    short: 'Requests',
    icon: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 14h4.5l1.5 2.5h4l1.5-2.5H20',
    filled:
      'M5.5 4h13A1.5 1.5 0 0 1 20 5.5V13h-5l-1.5 2.5h-3L9 13H4V5.5A1.5 1.5 0 0 1 5.5 4zM4 14.5h4.2l1.5 2.5h4.6l1.5-2.5H20v4a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z',
  },
  {
    id: 'allowed',
    label: 'Allowed',
    short: 'Allowed',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.2l2.7 2.7L16.2 9.4',
    filled: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm4.6 6.8-1.1-1.1-4.8 4.8-2.2-2.2-1.1 1.1 3.3 3.3z',
  },
  {
    id: 'pair',
    label: 'Pair device',
    short: 'Pair',
    icon: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM10.5 18h3',
    filled:
      'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zm2.5 14.3v1.4h3v-1.4z',
  },
];

export default function Sidebar(props: {
  view: View;
  collapsed: boolean;
  pendingCount: number;
  allowedCount: number;
  onnavigate: (view: View) => void;
}) {
  const countFor = (id: View) =>
    id === 'requests' ? props.pendingCount : id === 'allowed' ? props.allowedCount : 0;

  return (
    <nav class="ytside" classList={{ collapsed: props.collapsed }} aria-label="Sections">
      <For each={ITEMS}>
        {(item) => {
          const active = () => props.view === item.id;
          return (
            <button
              class="ytnav"
              classList={{ active: active() }}
              aria-current={active() ? 'page' : undefined}
              onClick={() => props.onnavigate(item.id)}
            >
              <span class="ytnav-iconwrap">
                <svg
                  class="ytnav-icon"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <Show
                    when={active()}
                    fallback={
                      <path
                        d={item.icon}
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    }
                  >
                    <path d={item.filled} fill="currentColor" fill-rule="evenodd" />
                  </Show>
                </svg>
                <Show when={item.id === 'requests' && props.pendingCount > 0}>
                  <span class="ytnav-dot" aria-hidden="true">
                    {props.pendingCount}
                  </span>
                </Show>
              </span>
              <span class="ytnav-label">{props.collapsed ? item.short : item.label}</span>
              <Show when={countFor(item.id) > 0}>
                <span class="ytnav-count" classList={{ pending: item.id === 'requests' }}>
                  {countFor(item.id)}
                  <span class="visually-hidden">
                    {item.id === 'requests' ? ' waiting' : ' allowed'}
                  </span>
                </span>
              </Show>
            </button>
          );
        }}
      </For>
    </nav>
  );
}
