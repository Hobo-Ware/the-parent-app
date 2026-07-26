/**
 * A signed, versioned snapshot of a whitelist for transport. A consumer device
 * verifies the signature before trusting the contents, so a man-in-the-middle
 * cannot feed a child an altered or widened whitelist. See
 * .agents/rules/safety-compliance.md.
 *
 * Uses the portable Web Crypto API (Ed25519) so the same code runs in a native
 * app, a browser, an extension, and a worker.
 */
import { z } from 'zod';
import { entryId, WhitelistEntrySchema } from './entry';
import { fromEntries, listEntries, type Whitelist } from './whitelist';

export const BUNDLE_VERSION = 1;

export const WhitelistBundleSchema = z.object({
  version: z.literal(BUNDLE_VERSION),
  familyId: z.string().min(1),
  issuedAtMs: z.number().int().nonnegative(),
  entries: z.array(WhitelistEntrySchema),
});

export type WhitelistBundle = z.infer<typeof WhitelistBundleSchema>;

export interface SignedBundle {
  readonly bundle: WhitelistBundle;
  readonly signature: string;
}

interface BuildBundleInput {
  readonly familyId: string;
  readonly issuedAtMs: number;
  readonly whitelist: Whitelist;
}

export function buildBundle({ familyId, issuedAtMs, whitelist }: BuildBundleInput): WhitelistBundle {
  const entries = [...listEntries(whitelist)].sort((a, b) =>
    entryId(a).localeCompare(entryId(b)),
  );
  return { version: BUNDLE_VERSION, familyId, issuedAtMs, entries };
}

export function bundleToWhitelist(bundle: WhitelistBundle): Whitelist {
  return fromEntries(bundle.entries);
}

/** Deterministic byte encoding so a signature is reproducible across runtimes. */
export function canonicalBytes(bundle: WhitelistBundle): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new TextEncoder().encode(canonicalize(bundle)));
}

export async function signBundle(
  bundle: WhitelistBundle,
  privateKey: CryptoKey,
): Promise<SignedBundle> {
  const signature = await crypto.subtle.sign('Ed25519', privateKey, canonicalBytes(bundle));
  return { bundle, signature: toBase64Url(new Uint8Array(signature)) };
}

/**
 * Verify a signed bundle and return its whitelist, or null if the signature is
 * invalid or the bundle is malformed. Returning null (never throwing on a bad
 * signature) keeps the default-deny posture: an untrusted bundle yields nothing.
 */
export async function verifyBundle(
  signed: SignedBundle,
  publicKey: CryptoKey,
): Promise<Whitelist | null> {
  const parsed = WhitelistBundleSchema.safeParse(signed.bundle);
  if (!parsed.success) return null;

  const ok = await crypto.subtle.verify(
    'Ed25519',
    publicKey,
    fromBase64Url(signed.signature),
    canonicalBytes(parsed.data),
  );
  if (!ok) return null;

  return bundleToWhitelist(parsed.data);
}

export async function generateSigningKeyPair(): Promise<CryptoKeyPair> {
  const result = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  // WebCrypto's lib types narrow asymmetric generateKey to CryptoKey; guard then cast.
  if (!('privateKey' in result)) throw new Error('expected an Ed25519 key pair');
  return result as unknown as CryptoKeyPair;
}

/**
 * Export the public (verify) key as a base64url string so it can travel in a
 * pairing QR. Raw bytes keep the type a plain string - no DOM JWK type leaks
 * into consumers that import this source.
 */
export async function exportVerifyKey(publicKey: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', publicKey);
  return toBase64Url(new Uint8Array(raw));
}

/** Re-import a public (verify) key a child received via pairing. */
export async function importVerifyKey(encodedKey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromBase64Url(encodedKey), { name: 'Ed25519' }, true, [
    'verify',
  ]);
}

/**
 * Export the private (signing) key so a curator can persist its family identity
 * across restarts. WebCrypto has no `raw` format for private keys, hence pkcs8.
 * Whatever stores this holds the power to sign whitelists for the family - see
 * .agents/rules/safety-compliance.md before choosing where it lands.
 */
export async function exportSigningKey(privateKey: CryptoKey): Promise<string> {
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', privateKey);
  return toBase64Url(new Uint8Array(pkcs8));
}

/** Re-import a persisted private (signing) key. */
export async function importSigningKey(encodedKey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('pkcs8', fromBase64Url(encodedKey), { name: 'Ed25519' }, true, [
    'sign',
  ]);
}

function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    const body = keys
      .map((k) => `${JSON.stringify(k)}:${canonicalize((value as Record<string, unknown>)[k])}`)
      .join(',');
    return `{${body}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
