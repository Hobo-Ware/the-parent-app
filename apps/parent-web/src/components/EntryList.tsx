import { DropdownMenu } from '@kobalte/core/dropdown-menu';
import { For, Show } from 'solid-js';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { createStableList } from '../lib/createStableList';
import { entryThumbnail } from '../lib/entryThumbnail';
import { fadeIn } from '../lib/fadeIn';
import { timeAgo } from '../lib/timeAgo';
import { TARGET_LABEL } from '../lib/targetLabel';
import { transitionName } from '../lib/viewTransition';

const KIND_LABEL: Record<Exclude<WhitelistEntry['kind'], 'youtube'>, string> = {
  website: 'Website',
  app: 'App',
  contact: 'Contact',
  domain: 'Domain',
};

const kindLabel = (entry: WhitelistEntry) =>
  entry.kind === 'youtube' ? TARGET_LABEL[entry.target] : KIND_LABEL[entry.kind];

export default function EntryList(props: {
  entries: readonly WhitelistEntry[];
  nowMs: number;
  onremove: (id: string) => void;
}) {
  const stable = createStableList(() => props.entries, entryId);
  const newestFirst = () => [...stable()].sort((a, b) => b.addedAtMs - a.addedAtMs);

  return (
    <Show
      when={props.entries.length > 0}
      fallback={
        <div class="empty-note">
          <p class="lead">Nothing is allowed yet</p>
          <p class="sub">
            Paste a YouTube link above, or approve a request. Only what you let in ever reaches your
            child.
          </p>
        </div>
      }
    >
      <ul class="hlist">
        <For each={newestFirst()}>
          {(entry) => {
            const thumb = entryThumbnail(entry);
            return (
              <li
                class="hrow"
                style={{
                  'view-transition-name': transitionName('entry', entryId(entry)),
                }}
              >
                <div class="hthumb">
                  <Show
                    when={thumb}
                    fallback={
                      <span class="avatar big" aria-hidden="true">
                        {entry.title.slice(0, 1)}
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
                  <span class="htitle">{entry.title}</span>
                  <span class="hmeta">
                    {kindLabel(entry)}
                    <span class="dot" aria-hidden="true" />
                    Added {timeAgo(entry.addedAtMs, props.nowMs)}
                  </span>
                </div>
                <DropdownMenu placement="bottom-end" gutter={4}>
                  <DropdownMenu.Trigger
                    class="icon-btn row-menu"
                    aria-label={`More for ${entry.title}`}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="5" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="12" cy="19" r="1.8" />
                    </svg>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content class="menu">
                      <DropdownMenu.Item
                        class="menu-item icon-item"
                        onSelect={() => props.onremove(entryId(entry))}
                      >
                        <svg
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
                          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                        <DropdownMenu.ItemLabel>Remove from Allowed</DropdownMenu.ItemLabel>
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu>
              </li>
            );
          }}
        </For>
      </ul>
    </Show>
  );
}
