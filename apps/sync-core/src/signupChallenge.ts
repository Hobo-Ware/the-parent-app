import { meetsSignupProof } from '@the-parent-app/core/signupProof';

const CHALLENGE_TTL_MS = 10 * 60 * 1000;

export interface SignupChallenger {
  issue(nowMs: number): Promise<string>;
  /** The challenge id when the proof is valid and unexpired, else null. */
  redeem(input: { challenge: string; nonce: number; nowMs: number }): Promise<string | null>;
}

const toBase64Url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

export function createSignupChallenger({
  secret,
  bits,
}: {
  secret: string;
  bits: number;
}): SignupChallenger {
  const key = crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  const encode = (text: string) => new TextEncoder().encode(text);

  return {
    async issue(nowMs) {
      const body = `${crypto.randomUUID()}.${nowMs + CHALLENGE_TTL_MS}`;
      const signature = await crypto.subtle.sign('HMAC', await key, encode(body));
      return `${body}.${toBase64Url(signature)}`;
    },

    async redeem({ challenge, nonce, nowMs }) {
      const [id, expiresAt, signature] = challenge.split('.');
      if (!id || !expiresAt || !signature) return null;
      if (!(Number(expiresAt) > nowMs)) return null;
      const signatureBytes = fromBase64Url(signature);
      if (!signatureBytes) return null;
      const signed = await crypto.subtle.verify(
        'HMAC',
        await key,
        signatureBytes,
        encode(`${id}.${expiresAt}`),
      );
      if (!signed) return null;
      return (await meetsSignupProof({ challenge, nonce, bits })) ? id : null;
    },
  };
}
