import { fromBase64Url, toBase64Url } from './base64Url';

const JWT_LIFETIME_S = 12 * 60 * 60;
const PUBLIC_KEY_BYTES = 65;
const PRIVATE_KEY_BYTES = 32;

export interface VapidKeys {
  /** Uncompressed P-256 point, base64url. This is also the key the browser subscribes with. */
  readonly publicKey: string;
  /** The 32-byte private scalar, base64url. */
  readonly privateKey: string;
  /** `mailto:` or `https:` contact the push services can reach. */
  readonly subject: string;
}

const encodeJson = (value: object) => toBase64Url(new TextEncoder().encode(JSON.stringify(value)));

async function importSigningKey({ publicKey, privateKey }: VapidKeys): Promise<CryptoKey> {
  const point = fromBase64Url(publicKey);
  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33)),
      d: privateKey,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

/** The ES256 JWT of RFC 8292, scoped to one push service origin. */
export async function signVapidJwt({
  vapid,
  audience,
  nowMs,
}: {
  vapid: VapidKeys;
  audience: string;
  nowMs: number;
}): Promise<string> {
  const unsigned = [
    encodeJson({ typ: 'JWT', alg: 'ES256' }),
    encodeJson({
      aud: audience,
      exp: Math.floor(nowMs / 1000) + JWT_LIFETIME_S,
      sub: vapid.subject,
    }),
  ].join('.');
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    await importSigningKey(vapid),
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function generateVapidKeys(): Promise<Pick<VapidKeys, 'publicKey' | 'privateKey'>> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
  ]);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  if (!jwk.d) throw new Error('exported key has no private part');
  return {
    publicKey: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
    privateKey: jwk.d,
  };
}

export interface VapidEnv {
  readonly VAPID_PUBLIC_KEY?: string;
  readonly VAPID_PRIVATE_KEY?: string;
  readonly VAPID_SUBJECT?: string;
}

const byteLength = (text: string): number | null => {
  try {
    return fromBase64Url(text).length;
  } catch {
    return null;
  }
};

/** Push stays off, rather than half-configured, unless all three values are present and well formed. */
export function vapidFromEnv(env: VapidEnv): VapidKeys | undefined {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env;
  if (!publicKey || !privateKey || !subject) return undefined;
  if (!/^(mailto:|https:\/\/)/.test(subject)) return undefined;
  if (byteLength(publicKey) !== PUBLIC_KEY_BYTES) return undefined;
  if (byteLength(privateKey) !== PRIVATE_KEY_BYTES) return undefined;
  return { publicKey, privateKey, subject };
}
