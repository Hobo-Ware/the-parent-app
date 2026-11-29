import { createSignal, Match, Show, Switch } from 'solid-js';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { isYouTubeShorts } from '@the-parent-app/core/isYouTubeShorts';
import { parseYouTubeRef } from '@the-parent-app/core/youtubeRef';
import { type LookupResponse } from '@the-parent-app/sync-protocol/messages';
import { fadeIn } from '../lib/fadeIn';
import { type EntryDraft } from '../lib/formEntry';
import { requestToEntry } from '../lib/requestToEntry';
import { TARGET_LABEL } from '../lib/targetLabel';
import AddEntryForm from './AddEntryForm';

type Status =
  | { kind: 'idle' }
  | { kind: 'looking' }
  | { kind: 'found'; preview: LookupResponse }
  | { kind: 'shorts' }
  | { kind: 'manual'; message: string; initial: Partial<EntryDraft> };

function manualDraft(input: string): Partial<EntryDraft> {
  const ref = parseYouTubeRef(input);
  if (!ref || ref.target === 'handle') return { kind: 'youtube' };
  return { kind: 'youtube', target: ref.target, value: ref.refId };
}

function FoundPreview(props: {
  preview: LookupResponse;
  allowedIds: ReadonlySet<string>;
  saving: boolean;
  onallow: (entry: WhitelistEntry) => void;
}) {
  const entry = () => requestToEntry(props.preview, Date.now());
  return (
    <>
      <div class="vthumb pthumb" classList={{ round: props.preview.target === 'channel' }}>
        <Show
          when={props.preview.thumbnailUrl}
          fallback={
            <span class="avatar big" aria-hidden="true">
              {props.preview.title.slice(0, 1)}
            </span>
          }
        >
          {(src) => <img ref={fadeIn} src={src()} alt="" referrerpolicy="no-referrer" />}
        </Show>
      </div>
      <div class="ptext">
        <span class="kind-pill">{TARGET_LABEL[props.preview.target]}</span>
        <h3 class="vtitle">{props.preview.title}</h3>
        <Show when={props.preview.channelTitle}>
          <p class="vchannel">{props.preview.channelTitle}</p>
        </Show>
        <Show
          when={!props.allowedIds.has(entryId(entry()))}
          fallback={<p class="vstats">Already allowed</p>}
        >
          <button
            class="primary"
            disabled={props.saving}
            aria-busy={props.saving}
            onClick={() => props.onallow(entry())}
          >
            Allow
          </button>
        </Show>
      </div>
    </>
  );
}

export default function AddFromLink(props: {
  lookup: (url: string) => Promise<LookupResponse | null>;
  allowedIds: ReadonlySet<string>;
  onallow: (entry: WhitelistEntry) => Promise<void>;
}) {
  const [url, setUrl] = createSignal('');
  const [status, setStatus] = createSignal<Status>({ kind: 'idle' });
  const [saving, setSaving] = createSignal(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const input = url().trim();
    if (!input) return;
    if (isYouTubeShorts(input)) {
      setStatus({ kind: 'shorts' });
      return;
    }
    setStatus({ kind: 'looking' });
    try {
      const preview = await props.lookup(input);
      setStatus(
        preview
          ? { kind: 'found', preview }
          : {
              kind: 'manual',
              message: 'We could not find that on YouTube. You can still add it by hand below.',
              initial: manualDraft(input),
            },
      );
    } catch {
      setStatus({
        kind: 'manual',
        message: 'The lookup did not work right now. You can still add it by hand below.',
        initial: manualDraft(input),
      });
    }
  };

  const allow = async (entry: WhitelistEntry) => {
    setSaving(true);
    try {
      await props.onallow(entry);
      setUrl('');
      setStatus({ kind: 'idle' });
    } finally {
      setSaving(false);
    }
  };

  const found = () => {
    const current = status();
    return current.kind === 'found' ? current.preview : null;
  };
  const manual = () => {
    const current = status();
    return current.kind === 'manual' ? current : null;
  };

  return (
    <section class="addlink">
      <form class="addlink-row" onSubmit={submit}>
        <label class="visually-hidden" for="yt-link">
          YouTube link
        </label>
        <input
          id="yt-link"
          type="url"
          inputmode="url"
          autocomplete="off"
          placeholder="Paste a YouTube link to a video, channel, or playlist"
          value={url()}
          onInput={(event) => setUrl(event.currentTarget.value)}
        />
        <button
          type="submit"
          disabled={!url().trim() || status().kind === 'looking'}
          aria-busy={status().kind === 'looking'}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21" />
          </svg>
          Look up
        </button>
      </form>

      <Switch>
        <Match when={status().kind === 'shorts'}>
          <p class="notice reveal" role="status">
            Shorts are blocked, so this link cannot be added.
          </p>
        </Match>
        <Match when={status().kind === 'looking' || status().kind === 'found'}>
          <div class="preview reveal">
            <Show
              when={found()}
              fallback={
                <>
                  <span class="vthumb skel" aria-hidden="true" />
                  <div class="ptext" aria-hidden="true">
                    <span class="skel skel-line" style={{ width: '18%' }} />
                    <span class="skel skel-line" style={{ width: '80%' }} />
                    <span class="skel skel-line" style={{ width: '45%' }} />
                    <span class="skel lookup-btn" />
                  </div>
                </>
              }
            >
              {(preview) => (
                <FoundPreview
                  preview={preview()}
                  allowedIds={props.allowedIds}
                  saving={saving()}
                  onallow={allow}
                />
              )}
            </Show>
          </div>
        </Match>
        <Match when={manual()} keyed>
          {(current) => (
            <div class="reveal">
              <p class="notice" role="status">
                {current.message}
              </p>
              <AddEntryForm busy={saving()} initial={current.initial} onadd={allow} />
            </div>
          )}
        </Match>
      </Switch>
    </section>
  );
}
