import { createSignal, Show } from 'solid-js';

export default function SetupCard(props: {
  initialCode: string;
  inviteRequired: boolean;
  canUsePasskeys: boolean;
  notice: string | null;
  busy: boolean;
  oncreate: (inviteCode: string) => void;
  onrestore: (recovery: string) => void;
  onpasskey: () => void;
}) {
  const [inviteCode, setInviteCode] = createSignal(props.initialCode);
  const [recovery, setRecovery] = createSignal('');

  const canCreate = () => !props.busy && (!props.inviteRequired || inviteCode().trim() !== '');

  const create = (event: SubmitEvent) => {
    event.preventDefault();
    if (canCreate()) props.oncreate(inviteCode().trim());
  };

  const restore = (event: SubmitEvent) => {
    event.preventDefault();
    if (recovery().trim()) props.onrestore(recovery().trim());
  };

  return (
    <section class="setup">
      <header class="intro">
        <h1>Welcome to The Parent App</h1>
        <p class="sub">Your child sees nothing until you approve it. Pick how you want to start.</p>
      </header>

      <Show when={props.notice}>
        <p class="notice" role="alert">
          {props.notice}
        </p>
      </Show>

      <div class="setup-card">
        <h2>Start a new family</h2>
        <p class="sub">
          First time here? Create your family, then pair your child's phone with a QR code. No
          account or email needed.
        </p>
        <form class="stack-form" onSubmit={create}>
          <Show when={props.inviteRequired}>
            <label class="field">
              <span>Invite code</span>
              <input
                id="invite-code"
                value={inviteCode()}
                onInput={(event) => setInviteCode(event.currentTarget.value)}
                autocomplete="off"
                autocapitalize="off"
                spellcheck={false}
                placeholder="Paste the invite code you were given"
              />
            </label>
          </Show>
          <button class="primary" type="submit" disabled={!canCreate()} aria-busy={props.busy}>
            {props.busy ? 'Setting up your family…' : 'Create my family'}
          </button>
        </form>
      </div>

      <p class="or" aria-hidden="true">
        or
      </p>

      <div class="setup-card">
        <h2>Join your family</h2>
        <p class="sub">
          Already set it up on another computer or phone? Sign in with your passkey, or paste the
          parent link or recovery code you saved there.
        </p>
        <Show when={props.canUsePasskeys}>
          <button
            class="primary passkey"
            type="button"
            onClick={() => props.onpasskey()}
            disabled={props.busy}
          >
            Sign in with passkey
          </button>
        </Show>
        <form class="stack-form" onSubmit={restore}>
          <label class="field">
            <span>Parent link or recovery code</span>
            <input
              id="recovery-code"
              value={recovery()}
              onInput={(event) => setRecovery(event.currentTarget.value)}
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              placeholder="Paste it here"
            />
          </label>
          <button type="submit" disabled={props.busy || !recovery().trim()}>
            Join family
          </button>
        </form>
      </div>
    </section>
  );
}
