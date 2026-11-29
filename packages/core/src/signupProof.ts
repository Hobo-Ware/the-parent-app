export const SIGNUP_PROOF_BITS = 19;
const BATCH = 256;

async function proofHash(challenge: string, nonce: number): Promise<Uint8Array> {
  const data = new TextEncoder().encode(`${challenge}:${nonce}`);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

export function leadingZeroBits(bytes: Uint8Array): number {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
}

export async function meetsSignupProof(input: {
  challenge: string;
  nonce: number;
  bits: number;
}): Promise<boolean> {
  if (!Number.isSafeInteger(input.nonce) || input.nonce < 0) return false;
  return leadingZeroBits(await proofHash(input.challenge, input.nonce)) >= input.bits;
}

export async function solveSignupProof({
  challenge,
  bits,
}: {
  challenge: string;
  bits: number;
}): Promise<number> {
  for (let start = 0; ; start += BATCH) {
    const nonces = Array.from({ length: BATCH }, (_, i) => start + i);
    const hashes = await Promise.all(nonces.map((nonce) => proofHash(challenge, nonce)));
    const hit = hashes.findIndex((hash) => leadingZeroBits(hash) >= bits);
    if (hit >= 0) return start + hit;
  }
}
