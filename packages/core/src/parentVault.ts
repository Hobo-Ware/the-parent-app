import { encodeParentLink, parseParentLink, type ParentLink } from './parentLink';

const VAULT_PREFIX = 'v1.';
const IV_BYTES = 12;

/** The passkey's PRF output. */
export type VaultSecret = ArrayBuffer | Uint8Array<ArrayBuffer>;

/** The fixed input for the passkey PRF extension; the output it yields is the vault secret. */
export const PARENT_VAULT_PRF_SALT = new TextEncoder().encode('the-parent-app parent vault v1');

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (ch) =>
      ch.charCodeAt(0),
    );
  } catch {
    return null;
  }
}

async function vaultKey(prfOutput: VaultSecret): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(),
      info: new TextEncoder().encode('parent-vault'),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealParentLink(link: ParentLink, prfOutput: VaultSecret): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plain = new TextEncoder().encode(encodeParentLink(link));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await vaultKey(prfOutput),
    plain,
  );
  const out = new Uint8Array(IV_BYTES + sealed.byteLength);
  out.set(iv);
  out.set(new Uint8Array(sealed), IV_BYTES);
  return VAULT_PREFIX + toBase64Url(out);
}

/** Null when the vault is malformed or was sealed by another passkey. */
export async function openParentLink(
  vault: string,
  prfOutput: VaultSecret,
): Promise<ParentLink | null> {
  if (!vault.startsWith(VAULT_PREFIX)) return null;
  const bytes = fromBase64Url(vault.slice(VAULT_PREFIX.length));
  if (!bytes || bytes.length <= IV_BYTES) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, IV_BYTES) },
      await vaultKey(prfOutput),
      bytes.slice(IV_BYTES),
    );
    return parseParentLink(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}
