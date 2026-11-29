import { describe, expect, test } from 'bun:test';
import { leadingZeroBits, meetsSignupProof, solveSignupProof } from './signupProof';

describe('core: signupProof', () => {
  test('counts leading zero bits across bytes', () => {
    expect(leadingZeroBits(new Uint8Array([0xff]))).toBe(0);
    expect(leadingZeroBits(new Uint8Array([0x01]))).toBe(7);
    expect(leadingZeroBits(new Uint8Array([0x00, 0x20]))).toBe(10);
    expect(leadingZeroBits(new Uint8Array([0x00, 0x00]))).toBe(16);
  });

  test('a solved nonce passes the check for its own challenge only', async () => {
    const nonce = await solveSignupProof({ challenge: 'abc', bits: 10 });
    expect(await meetsSignupProof({ challenge: 'abc', nonce, bits: 10 })).toBe(true);
    expect(await meetsSignupProof({ challenge: 'abd', nonce, bits: 30 })).toBe(false);
  });

  test('rejects nonces that are not whole non-negative numbers', async () => {
    for (const nonce of [-1, 1.5, Number.NaN]) {
      expect(await meetsSignupProof({ challenge: 'abc', nonce, bits: 0 })).toBe(false);
    }
  });
});
