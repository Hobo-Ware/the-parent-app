import QRCode from 'qrcode';
import { createSignal, Show } from 'solid-js';
import { encodePairingPayload, type PairingPayload } from '@the-parent-app/core/pairing';
import { fadeIn } from '../lib/fadeIn';

export default function PairPanel(props: { pair: () => Promise<PairingPayload | null> }) {
  const [qrDataUrl, setQrDataUrl] = createSignal('');
  const [code, setCode] = createSignal('');
  const [copied, setCopied] = createSignal(false);
  const [generating, setGenerating] = createSignal(false);

  const doPair = async () => {
    setGenerating(true);
    try {
      const pairing = await props.pair();
      if (!pairing) return;
      const encoded = encodePairingPayload(pairing);
      setCode(encoded);
      setCopied(false);
      setQrDataUrl(
        await QRCode.toDataURL(encoded, { margin: 4, width: 600, errorCorrectionLevel: 'M' }),
      );
    } finally {
      setGenerating(false);
    }
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(code());
    setCopied(true);
  };

  return (
    <section class="pair">
      <div class="qr-box">
        <Show
          when={qrDataUrl()}
          keyed
          fallback={
            <svg
              class="qr-ghost"
              width="72"
              height="72"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" />
            </svg>
          }
        >
          {(src) => (
            <img ref={fadeIn} class="qr" src={src} alt="Pairing QR code" width="264" height="264" />
          )}
        </Show>
      </div>
      <div class="pair-side">
        <p class="lead">Show this code to your child's phone</p>
        <p class="hint">
          Open the kids app on the phone and scan the code. It gives the phone read-only access, and
          you can remove it at any time.
        </p>
        <div class="row">
          <button class="primary" onClick={doPair} disabled={generating()} aria-busy={generating()}>
            {qrDataUrl() ? 'New code' : 'Show QR code'}
          </button>
          <button onClick={copyCode} disabled={!code()}>
            {copied() ? 'Copied' : 'Copy code'}
          </button>
        </div>
      </div>
    </section>
  );
}
