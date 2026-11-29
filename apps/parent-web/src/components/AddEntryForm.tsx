import { Select } from '@kobalte/core/select';
import { createSignal, Show } from 'solid-js';
import { type WhitelistEntry, type WhitelistEntryKind } from '@the-parent-app/core/entry';
import {
  draftToEntry,
  emptyDraft,
  VALUE_LABEL,
  type EntryDraft,
  type YouTubeTarget,
} from '../lib/formEntry';

interface Option<T extends string> {
  value: T;
  label: string;
}

const KINDS: Option<WhitelistEntryKind>[] = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'website', label: 'Website' },
  { value: 'app', label: 'App' },
  { value: 'domain', label: 'Domain' },
  { value: 'contact', label: 'Contact' },
];
const TARGETS: Option<YouTubeTarget>[] = [
  { value: 'channel', label: 'Channel' },
  { value: 'playlist', label: 'Playlist' },
  { value: 'video', label: 'Video' },
];

function Picker<T extends string>(props: {
  label: string;
  options: Option<T>[];
  value: T;
  onchange: (value: T) => void;
}) {
  return (
    <Select<Option<T>>
      class="field"
      options={props.options}
      optionValue="value"
      optionTextValue="label"
      value={props.options.find((option) => option.value === props.value)}
      onChange={(option) => option && props.onchange(option.value)}
      gutter={4}
      itemComponent={(item) => (
        <Select.Item item={item.item} class="sel-item">
          <Select.ItemLabel>{item.item.rawValue.label}</Select.ItemLabel>
        </Select.Item>
      )}
    >
      <Select.Label as="span">{props.label}</Select.Label>
      <Select.Trigger class="sel-trigger">
        <Select.Value<Option<T>>>{(state) => state.selectedOption().label}</Select.Value>
        <span aria-hidden="true">▾</span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content class="sel-content">
          <Select.Listbox />
        </Select.Content>
      </Select.Portal>
    </Select>
  );
}

export default function AddEntryForm(props: {
  busy: boolean;
  onadd: (entry: WhitelistEntry) => void;
  initial?: Partial<EntryDraft>;
}) {
  const startDraft = (): EntryDraft => ({ ...emptyDraft(), ...props.initial });
  const [draft, setDraft] = createSignal<EntryDraft>(startDraft());
  const candidate = () => draftToEntry(draft(), Date.now());
  const update = (patch: Partial<EntryDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const entry = candidate();
    if (!entry) return;
    props.onadd(entry);
    setDraft(startDraft());
  };

  return (
    <form class="stack-form entry-form" onSubmit={submit}>
      <p class="sub">Add an item by hand with its id and the title your child will see.</p>
      <div class="row">
        <Picker
          label="Kind"
          options={KINDS}
          value={draft().kind}
          onchange={(kind) => update({ kind })}
        />
        <Show when={draft().kind === 'youtube'}>
          <Picker
            label="Target"
            options={TARGETS}
            value={draft().target}
            onchange={(target) => update({ target })}
          />
        </Show>
      </div>

      <label class="field">
        <span>{VALUE_LABEL[draft().kind]}</span>
        <input
          id="entry-value"
          value={draft().value}
          onInput={(event) => update({ value: event.currentTarget.value })}
          placeholder="value to allow"
        />
      </label>

      <label class="field">
        <span>Title (what your child sees)</span>
        <input
          id="entry-title"
          value={draft().title}
          onInput={(event) => update({ title: event.currentTarget.value })}
          placeholder="e.g. Science for Kids"
        />
      </label>

      <button class="primary" type="submit" disabled={!candidate() || props.busy}>
        {props.busy ? 'Saving…' : 'Allow this'}
      </button>
    </form>
  );
}
