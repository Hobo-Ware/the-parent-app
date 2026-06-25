import { describe, expect, test } from 'bun:test';
import {
  createPairingPayload,
  decodePairingPayload,
  encodePairingPayload,
  generateDeviceToken,
  type PairingPayload,
} from './pairing';

const payload: PairingPayload = {
  familyId: 'fam-1',
  deviceToken: generateDeviceToken(),
  syncEndpoint: 'https://sync.example.com',
};

describe('core: pairing', () => {
  test('device tokens are high-entropy and unique', () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateDeviceToken()));
    expect(tokens.size).toBe(100);
    for (const token of tokens) expect(token.length).toBeGreaterThanOrEqual(40);
  });

  test('encode -> decode round-trips', () => {
    const encoded = encodePairingPayload(payload);
    expect(decodePairingPayload(encoded)).toEqual(payload);
  });

  test('malformed payloads decode to null, never throw', () => {
    expect(decodePairingPayload('not-base64-!!')).toBeNull();
    expect(decodePairingPayload(btoa('{"familyId":"x"}'))).toBeNull();
  });

  test('createPairingPayload rejects a non-URL endpoint', () => {
    expect(() =>
      createPairingPayload({ ...payload, syncEndpoint: 'not-a-url' }),
    ).toThrow();
  });
});
