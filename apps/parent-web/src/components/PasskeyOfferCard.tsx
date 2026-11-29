import { Show } from 'solid-js';

export default function PasskeyOfferCard(props: {
  busy: boolean;
  notice: string | null;
  oncreate: () => void;
  onskip: () => void;
}) {
  return (
    <section class="setup">
      <div class="setup-card">
        <h1>Add a passkey</h1>
        <p class="sub">
          A passkey lets you open your family on another computer or phone. It uses your
          fingerprint, face or screen lock, with no password to remember.
        </p>
        <Show when={props.notice}>
          <p class="notice" role="alert">
            {props.notice}
          </p>
        </Show>
        <div class="actions">
          <button
            class="primary"
            onClick={() => props.oncreate()}
            disabled={props.busy}
            aria-busy={props.busy}
          >
            Create passkey
          </button>
          <button onClick={() => props.onskip()} disabled={props.busy}>
            Not now
          </button>
        </div>
        <p class="hint">You can add one later from Pair device.</p>
      </div>
    </section>
  );
}
