import { describe, expect, test } from 'bun:test';
import { fromBase64Url, toBase64Url } from './base64Url';
import { encryptPayload, MAX_PAYLOAD_BYTES } from './encryptPayload';
import { createBrowserPush, generateBrowserPush, importPrivateKey } from './fakeBrowserPush';

// RFC 8291 appendix A.
const VECTOR = {
  plaintext: 'When I grow up, I want to be a watermelon',
  senderPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  senderPublic:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  receiverPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  receiverPublic:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  authSecret: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

describe('sync-core: web push payload encryption', () => {
  test('should produce the exact message of the RFC 8291 test vector', async () => {
    const body = await encryptPayload({
      payload: new TextEncoder().encode(VECTOR.plaintext),
      keys: { p256dh: VECTOR.receiverPublic, auth: VECTOR.authSecret },
      salt: fromBase64Url(VECTOR.salt),
      senderKeys: {
        privateKey: await importPrivateKey({
          publicKey: VECTOR.senderPublic,
          privateKey: VECTOR.senderPrivate,
          algorithm: 'ECDH',
          usages: ['deriveBits'],
        }),
        publicKey: fromBase64Url(VECTOR.senderPublic),
      },
    });
    expect(toBase64Url(body)).toBe(VECTOR.body);
  });

  test('should let the receiver decrypt the RFC 8291 test vector message', async () => {
    const browser = await createBrowserPush({
      publicKey: VECTOR.receiverPublic,
      privateKey: await importPrivateKey({
        publicKey: VECTOR.receiverPublic,
        privateKey: VECTOR.receiverPrivate,
        algorithm: 'ECDH',
        usages: ['deriveBits'],
      }),
      authSecret: VECTOR.authSecret,
    });
    expect(await browser.decrypt(fromBase64Url(VECTOR.body))).toBe(VECTOR.plaintext);
  });

  test('should round-trip with fresh keys and a new salt every time', async () => {
    const browser = await generateBrowserPush();
    const payload = new TextEncoder().encode('{"kind":"new-request","title":"Baby shark ☺"}');
    const first = await encryptPayload({ payload, keys: browser.keys });
    const second = await encryptPayload({ payload, keys: browser.keys });

    expect(await browser.decrypt(first)).toBe('{"kind":"new-request","title":"Baby shark ☺"}');
    expect(toBase64Url(first)).not.toBe(toBase64Url(second));
  });

  test('should not let a different browser decrypt the message', async () => {
    const intended = await generateBrowserPush();
    const other = await generateBrowserPush();
    const body = await encryptPayload({ payload: new Uint8Array([1, 2, 3]), keys: intended.keys });
    expect(other.decrypt(body)).rejects.toThrow();
  });

  test('should keep a message inside one 4096-byte record', async () => {
    const browser = await generateBrowserPush();
    const body = await encryptPayload({
      payload: new Uint8Array(MAX_PAYLOAD_BYTES).fill(97),
      keys: browser.keys,
    });
    expect(body.length).toBe(4096);
    expect(
      encryptPayload({ payload: new Uint8Array(MAX_PAYLOAD_BYTES + 1), keys: browser.keys }),
    ).rejects.toThrow('too large');
  });
});
