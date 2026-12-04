const CODE_DIGITS = 6;
const CODE_SPACE = 10 ** CODE_DIGITS;
const UNBIASED_LIMIT = Math.floor(2 ** 32 / CODE_SPACE) * CODE_SPACE;

/** A uniformly random 6-digit code; the one impure call in the email rules. */
export function generateVerificationCode(): string {
  const word = new Uint32Array(1);
  do crypto.getRandomValues(word);
  while ((word[0] ?? 0) >= UNBIASED_LIMIT);
  return String((word[0] ?? 0) % CODE_SPACE).padStart(CODE_DIGITS, '0');
}

/** Binds a code to the family and address it was sent for, so the address itself is never stored before it is proven. */
export async function hashVerificationCode(input: {
  familyId: string;
  email: string;
  code: string;
}): Promise<string> {
  const data = new TextEncoder().encode(`${input.familyId}\n${input.email}\n${input.code}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
