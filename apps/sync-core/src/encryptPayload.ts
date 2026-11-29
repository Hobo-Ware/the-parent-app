import { fromBase64Url } from './base64Url';

const RECORD_SIZE = 4096;
const SENDER_KEY_BYTES = 65;
const SALT_BYTES = 16;
const HEADER_BYTES = SALT_BYTES + 4 + 1 + SENDER_KEY_BYTES;
const AEAD_TAG_BYTES = 16;
const LAST_RECORD_DELIMITER = 0x02;

/** Push services must accept 4096 bytes of body, so a single record is all we ever send. */
export const MAX_PAYLOAD_BYTES = RECORD_SIZE - HEADER_BYTES - AEAD_TAG_BYTES - 1;

export interface SenderKeys {
  readonly privateKey: CryptoKey;
  /** Uncompressed P-256 point, 65 bytes. */
  readonly publicKey: Uint8Array;
}

const encoder = new TextEncoder();

function concat(...parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  parts.reduce((offset, part) => {
    out.set(part, offset);
    return offset + part.length;
  }, 0);
  return out;
}

async function hkdf({
  secret,
  salt,
  info,
  bytes,
}: {
  secret: Uint8Array<ArrayBuffer>;
  salt: Uint8Array<ArrayBuffer>;
  info: Uint8Array<ArrayBuffer>;
  bytes: number;
}): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    bytes * 8,
  );
  return new Uint8Array(derived);
}

async function generateSenderKeys(): Promise<SenderKeys> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  return {
    privateKey: pair.privateKey,
    publicKey: new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)),
  };
}

/**
 * RFC 8291 (Web Push message encryption) with the aes128gcm content coding of
 * RFC 8188, as one record. `salt` and `senderKeys` are only injected by the
 * RFC's test vector; every real message gets fresh ones.
 */
export async function encryptPayload({
  payload,
  keys,
  salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES)),
  senderKeys,
}: {
  payload: Uint8Array;
  keys: { readonly p256dh: string; readonly auth: string };
  salt?: Uint8Array<ArrayBuffer>;
  senderKeys?: SenderKeys;
}): Promise<Uint8Array<ArrayBuffer>> {
  if (payload.length > MAX_PAYLOAD_BYTES) throw new Error('push payload is too large');

  const receiverPublic = fromBase64Url(keys.p256dh);
  const authSecret = fromBase64Url(keys.auth);
  const sender = senderKeys ?? (await generateSenderKeys());

  const receiverKey = await crypto.subtle.importKey(
    'raw',
    receiverPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey }, sender.privateKey, 256),
  );

  const inputKey = await hkdf({
    secret: sharedSecret,
    salt: authSecret,
    info: concat(encoder.encode('WebPush: info\0'), receiverPublic, sender.publicKey),
    bytes: 32,
  });
  const contentKey = await hkdf({
    secret: inputKey,
    salt,
    info: encoder.encode('Content-Encoding: aes128gcm\0'),
    bytes: 16,
  });
  const nonce = await hkdf({
    secret: inputKey,
    salt,
    info: encoder.encode('Content-Encoding: nonce\0'),
    bytes: 12,
  });

  const cipherKey = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce },
      cipherKey,
      concat(payload, Uint8Array.of(LAST_RECORD_DELIMITER)),
    ),
  );

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, RECORD_SIZE);
  return concat(salt, recordSize, Uint8Array.of(sender.publicKey.length), sender.publicKey, ciphertext);
}
