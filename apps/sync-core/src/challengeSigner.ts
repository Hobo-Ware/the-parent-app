const CHALLENGE_TTL_MS = 10 * 60 * 1000;

export interface ChallengeSigner {
  /** `<id>.<expiresAtMs>.<signature>`, bound to `purpose`. */
  issue(purpose: string, nowMs: number): Promise<string>;
  /** The challenge id when it was signed here for `purpose` and has not expired, else null. */
  verify(challenge: string, purpose: string, nowMs: number): Promise<string | null>;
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

export function createChallengeSigner(secret: string): ChallengeSigner {
  const key = crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  const signed = (purpose: string, body: string) => new TextEncoder().encode(`${purpose}|${body}`);

  return {
    async issue(purpose, nowMs) {
      const body = `${crypto.randomUUID()}.${nowMs + CHALLENGE_TTL_MS}`;
      const signature = await crypto.subtle.sign('HMAC', await key, signed(purpose, body));
      return `${body}.${toBase64Url(signature)}`;
    },

    async verify(challenge, purpose, nowMs) {
      const [id, expiresAt, signature] = challenge.split('.');
      if (!id || !expiresAt || !signature) return null;
      if (!(Number(expiresAt) > nowMs)) return null;
      const signatureBytes = fromBase64Url(signature);
      if (!signatureBytes) return null;
      const ok = await crypto.subtle.verify(
        'HMAC',
        await key,
        signatureBytes,
        signed(purpose, `${id}.${expiresAt}`),
      );
      return ok ? id : null;
    },
  };
}
