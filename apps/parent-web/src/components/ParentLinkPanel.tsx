import QRCode from 'qrcode';
import { createSignal, Match, Show, Switch } from 'solid-js';
import { encodeParentLink, type ParentLink } from '@the-parent-app/core/parentLink';
import { parentLinkUrl } from '../lib/parentFragment';

type Shown = 'none' | 'link' | 'recovery';

export default function ParentLinkPanel(props: {
  parentLink: () => Promise<ParentLink>;
  canUsePasskeys: boolean;
  onaddpasskey: () => Promise<string>;
}) {
  const [passkeyBusy, setPasskeyBusy] = createSignal(false);
  const [passkeyNote, setPasskeyNote] = createSignal('');
  const [code, setCode] = createSignal('');
  const [linkUrl, setLinkUrl] = createSignal('');
  const [qrDataUrl, setQrDataUrl] = createSignal('');
  const [shown, setShown] = createSignal<Shown>('none');
  const [copied, setCopied] = createSignal<'none' | 'link' | 'code'>('none');

  const addPasskey = async () => {
    setPasskeyBusy(true);
    setPasskeyNote(await props.onaddpasskey());
    setPasskeyBusy(false);
  };

  const ensureCode = async () => {
    if (code()) return;
    const encoded = encodeParentLink(await props.parentLink());
    const url = parentLinkUrl(location.origin, encoded);
    setQrDataUrl(await QRCode.toDataURL(url, { margin: 4, width: 600, errorCorrectionLevel: 'L' }));
    setLinkUrl(url);
    setCode(encoded);
  };

  const show = async (which: 'link' | 'recovery') => {
    await ensureCode();
    setCopied('none');
    setShown((current) => (current === which ? 'none' : which));
  };

  const copy = async (which: 'link' | 'code') => {
    await navigator.clipboard.writeText(which === 'link' ? linkUrl() : code());
    setCopied(which);
  };

  return (
    <section class="plink">
      <h2>Other parent devices</h2>
      <p class="hint">
        Manage this family from your phone or another browser, or keep a recovery code in case this
        browser is cleared.
      </p>
      <div class="plink-actions">
        <Show when={props.canUsePasskeys}>
          <button onClick={addPasskey} disabled={passkeyBusy()} aria-busy={passkeyBusy()}>
            Add a passkey
          </button>
        </Show>
        <button aria-pressed={shown() === 'link'} onClick={() => show('link')}>
          Link another parent device
        </button>
        <button aria-pressed={shown() === 'recovery'} onClick={() => show('recovery')}>
          Save recovery code
        </button>
      </div>

      <Show when={passkeyNote()}>
        <p class="hint reveal" role="status">
          {passkeyNote()}
        </p>
      </Show>

      <Show when={shown() !== 'none'}>
        <p class="warning reveal" role="note">
          Anyone with this {shown() === 'link' ? 'link' : 'code'} can change what your child is
          allowed to watch. Only share it with another parent, and never post it anywhere.
        </p>
      </Show>

      <Switch>
        <Match when={shown() === 'link'}>
          <div class="qr-wrap reveal">
            <img class="qr" src={qrDataUrl()} alt="Parent link QR code" width="264" height="264" />
            <div class="qr-side">
              <p class="hint">
                Scan this with the other parent's phone camera, or copy the link and open it there.
              </p>
              <button onClick={() => copy('link')}>
                {copied() === 'link' ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
        </Match>
        <Match when={shown() === 'recovery'}>
          <div class="recovery reveal">
            <label class="hint" for="recovery-code">
              Keep this somewhere safe, like a password manager. Paste it on the start screen to get
              this family back.
            </label>
            <textarea id="recovery-code" readOnly rows={4} value={code()} />
            <button onClick={() => copy('code')}>
              {copied() === 'code' ? 'Copied' : 'Copy recovery code'}
            </button>
          </div>
        </Match>
      </Switch>
    </section>
  );
}
