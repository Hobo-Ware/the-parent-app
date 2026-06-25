/**
 * Device pairing. A parent issues a short, device-bound, revocable token that
 * grants a child device read-only access to one family's whitelist. The token
 * is never a password a child manages. The QR/string encoding here is what a
 * parent app renders and a child app scans; rendering itself is UI. See
 * .agents/rules/safety-compliance.md.
 */
import { z } from 'zod';

export const PairingPayloadSchema = z.object({
  familyId: z.string().min(1),
  deviceToken: z.string().min(1),
  syncEndpoint: z.string().url(),
});

export type PairingPayload = z.infer<typeof PairingPayloadSchema>;

const TOKEN_BYTES = 32;

/** A high-entropy, URL-safe device token. Random - the one impure call here. */
export function generateDeviceToken(): string {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function createPairingPayload(input: PairingPayload): PairingPayload {
  return PairingPayloadSchema.parse(input);
}

export function encodePairingPayload(payload: PairingPayload): string {
  return btoa(JSON.stringify(PairingPayloadSchema.parse(payload)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

export function decodePairingPayload(encoded: string): PairingPayload | null {
  try {
    const json = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
    const result = PairingPayloadSchema.safeParse(JSON.parse(json));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
