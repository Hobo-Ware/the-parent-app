import { base64URLStringToBuffer, bufferToBase64URLString } from '@simplewebauthn/browser';
import { type SyncClient } from '@the-parent-app/api-client';
import { type ParentLink } from '@the-parent-app/core/parentLink';
import {
  PARENT_VAULT_PRF_SALT,
  openParentLink,
  sealParentLink,
} from '@the-parent-app/core/parentVault';

const RP_ID = 'hoboware.dev';
const CHALLENGE_BYTES = 32;

type Credentials = Pick<CredentialsContainer, 'get'>;
type VaultClient = Pick<SyncClient, 'claimFamily' | 'storeVault' | 'listVaults'>;

export type SaveFamilyResult = 'saved' | 'unsupported';
export type OpenFamilyResult =
  | { readonly kind: 'unlocked'; readonly link: ParentLink }
  | { readonly kind: 'no-vaults' }
  | { readonly kind: 'unsupported' }
  | { readonly kind: 'failed' };

interface PrfResults {
  prf?: { results?: { first?: ArrayBuffer } };
}

interface PrfKey {
  readonly credentialId: string;
  readonly secret: ArrayBuffer;
}

export function passkeysSupported(): boolean {
  return typeof PublicKeyCredential !== 'undefined' && typeof navigator.credentials?.get === 'function';
}

async function prfKey({
  credentials,
  credentialIds,
}: {
  credentials: Credentials;
  credentialIds: readonly string[];
}): Promise<PrfKey | null> {
  const credential = (await credentials.get({
    publicKey: {
      rpId: RP_ID,
      challenge: crypto.getRandomValues(new Uint8Array(CHALLENGE_BYTES)),
      userVerification: 'preferred',
      allowCredentials: credentialIds.map((id) => ({
        type: 'public-key',
        id: base64URLStringToBuffer(id),
      })),
      extensions: { prf: { eval: { first: PARENT_VAULT_PRF_SALT } } },
    },
  })) as PublicKeyCredential | null;
  const secret = (credential?.getClientExtensionResults() as PrfResults | undefined)?.prf?.results?.first;
  if (!credential || !secret) return null;
  return { credentialId: bufferToBase64URLString(credential.rawId), secret };
}

export async function saveFamilyToAccount({
  client,
  link,
  credentials = navigator.credentials,
}: {
  client: VaultClient;
  link: ParentLink;
  credentials?: Credentials;
}): Promise<SaveFamilyResult> {
  await client.claimFamily(link);
  const key = await prfKey({ credentials, credentialIds: [] });
  if (!key) return 'unsupported';

  await client.storeVault({
    familyId: link.familyId,
    ownerToken: link.ownerToken,
    credentialId: key.credentialId,
    vault: await sealParentLink(link, key.secret),
  });
  return 'saved';
}

export async function openFamilyFromAccount({
  client,
  credentials = navigator.credentials,
}: {
  client: VaultClient;
  credentials?: Credentials;
}): Promise<OpenFamilyResult> {
  const vaults = await client.listVaults();
  if (vaults.length === 0) return { kind: 'no-vaults' };

  const key = await prfKey({
    credentials,
    credentialIds: [...new Set(vaults.map((vault) => vault.credentialId))],
  });
  if (!key) return { kind: 'unsupported' };

  for (const vault of vaults.filter((v) => v.credentialId === key.credentialId)) {
    const link = await openParentLink(vault.vault, key.secret);
    if (link) return { kind: 'unlocked', link };
  }
  return { kind: 'failed' };
}

export function passkeyErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return 'The passkey prompt was closed. Try again when you are ready.';
  }
  return 'Something went wrong with the passkey. Try again in a moment.';
}
