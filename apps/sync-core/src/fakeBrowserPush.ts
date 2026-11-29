/** The receiving end of Web Push (RFC 8291), for tests and local runs: a browser's keys plus decryption. */
import { fromBase64Url, toBase64Url } from './base64Url';

const encoder = new TextEncoder();

export interface FakeBrowserPush {
  readonly keys: { readonly p256dh: string; readonly auth: string };
  decrypt(body: Uint8Array): Promise<string>;
}

export async function importPrivateKey({
  publicKey,
  privateKey,
  algorithm,
  usages,
}: {
  publicKey: string;
  privateKey: string;
  algorithm: 'ECDH' | 'ECDSA';
  usages: readonly ('deriveBits' | 'sign')[];
}): Promise<CryptoKey> {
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
    { name: algorithm, namedCurve: 'P-256' },
    false,
    [...usages],
  );
}

async function hkdf(
  secret: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8),
  );
}

export async function createBrowserPush({
  publicKey,
  privateKey,
  authSecret,
}: {
  publicKey: string;
  privateKey: CryptoKey;
  authSecret: string;
}): Promise<FakeBrowserPush> {
  const receiverPublic = fromBase64Url(publicKey);
  const auth = fromBase64Url(authSecret);

  return {
    keys: { p256dh: publicKey, auth: authSecret },
    async decrypt(body) {
      const salt = body.slice(0, 16);
      const idLength = body[20] ?? 0;
      const senderPublic = body.slice(21, 21 + idLength);
      const ciphertext = body.slice(21 + idLength);

      const senderKey = await crypto.subtle.importKey(
        'raw',
        senderPublic,
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        [],
      );
      const shared = new Uint8Array(
        await crypto.subtle.deriveBits({ name: 'ECDH', public: senderKey }, privateKey, 256),
      );
      const info = new Uint8Array([
        ...encoder.encode('WebPush: info\0'),
        ...receiverPublic,
        ...senderPublic,
      ]);
      const inputKey = await hkdf(shared, auth, info, 32);
      const contentKey = await hkdf(inputKey, salt, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
      const nonce = await hkdf(inputKey, salt, encoder.encode('Content-Encoding: nonce\0'), 12);

      const cipherKey = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['decrypt']);
      const padded = new Uint8Array(
        await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, cipherKey, ciphertext),
      );
      const end = padded.findLastIndex((byte) => byte !== 0);
      if (padded[end] !== 0x02) throw new Error('not the last record');
      return new TextDecoder().decode(padded.slice(0, end));
    },
  };
}

export async function generateBrowserPush(): Promise<FakeBrowserPush> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  return createBrowserPush({
    publicKey: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
    privateKey: pair.privateKey,
    authSecret: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
  });
}
