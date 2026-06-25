/**
 * Device pairing. A parent issues a short, device-bound, revocable token that
 * grants a child device read-only access to one family's whitelist. The token
 * is never a password a child manages.
 *
 * Two shapes: the server issues a DeviceGrant (no key material); the parent app
 * augments it with the family's public verify key to form the PairingPayload
 * that is encoded into the QR. The child needs that key to verify pulled
 * bundles, so distributing it via the QR is what makes signing meaningful. See
 * .agents/rules/safety-compliance.md.
 */
import { z } from 'zod';

export const DeviceGrantSchema = z.object({
  familyId: z.string().min(1),
  deviceToken: z.string().min(1),
  syncEndpoint: z.string().url(),
});

export type DeviceGrant = z.infer<typeof DeviceGrantSchema>;

export const PairingPayloadSchema = DeviceGrantSchema.extend({
  publicKey: z.string().min(1),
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

export function createDeviceGrant(input: DeviceGrant): DeviceGrant {
  return DeviceGrantSchema.parse(input);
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
