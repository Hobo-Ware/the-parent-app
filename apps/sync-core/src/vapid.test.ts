import { describe, expect, test } from 'bun:test';
import { fromBase64Url } from './base64Url';
import { generateVapidKeys, signVapidJwt, vapidFromEnv, type VapidKeys } from './vapid';

async function newVapid(): Promise<VapidKeys> {
  return { ...(await generateVapidKeys()), subject: 'mailto:parent@example.com' };
}

const decodePart = (part: string | undefined) =>
  JSON.parse(new TextDecoder().decode(fromBase64Url(part ?? '')));

describe('sync-core: VAPID', () => {
  test('should sign a JWT that verifies with the public key and carries the claims', async () => {
    const vapid = await newVapid();
    const jwt = await signVapidJwt({
      vapid,
      audience: 'https://fcm.googleapis.com',
      nowMs: 1_700_000_000_000,
    });
    const [header, claims, signature] = jwt.split('.');

    expect(decodePart(header)).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(decodePart(claims)).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: 1_700_000_000 + 12 * 60 * 60,
      sub: 'mailto:parent@example.com',
    });

    const publicKey = await crypto.subtle.importKey(
      'raw',
      fromBase64Url(vapid.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const verify = (data: string) =>
      crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        publicKey,
        fromBase64Url(signature ?? ''),
        new TextEncoder().encode(data),
      );
    expect(await verify(`${header}.${claims}`)).toBe(true);
    expect(await verify(`${header}.${claims}x`)).toBe(false);
  });

  test('should not verify under a different key', async () => {
    const jwt = await signVapidJwt({ vapid: await newVapid(), audience: 'https://a', nowMs: 0 });
    const [header, claims, signature] = jwt.split('.');
    const other = await newVapid();
    const key = await crypto.subtle.importKey(
      'raw',
      fromBase64Url(other.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    expect(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key,
        fromBase64Url(signature ?? ''),
        new TextEncoder().encode(`${header}.${claims}`),
      ),
    ).toBe(false);
  });

  test('should generate a 65-byte public key and a 32-byte private key', async () => {
    const keys = await generateVapidKeys();
    expect(fromBase64Url(keys.publicKey)).toHaveLength(65);
    expect(fromBase64Url(keys.privateKey)).toHaveLength(32);
  });

  test('should read keys from the environment only when all three are well formed', async () => {
    const keys = await generateVapidKeys();
    const env = {
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      VAPID_SUBJECT: 'mailto:parent@example.com',
    };
    expect(vapidFromEnv(env)).toEqual({ ...keys, subject: 'mailto:parent@example.com' });
    expect(vapidFromEnv({})).toBeUndefined();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: undefined })).toBeUndefined();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: 'parent@example.com' })).toBeUndefined();
    expect(vapidFromEnv({ ...env, VAPID_PRIVATE_KEY: keys.publicKey })).toBeUndefined();
    expect(vapidFromEnv({ ...env, VAPID_PUBLIC_KEY: 'not base64 !!' })).toBeUndefined();
  });
});
