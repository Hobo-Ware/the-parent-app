import {
  base64URLStringToBuffer,
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { type SyncClient } from '@the-parent-app/api-client';
import { type ParentLink } from '@the-parent-app/core/parentLink';
import {
  PARENT_VAULT_PRF_SALT,
  openParentLink,
  sealParentLink,
} from '@the-parent-app/core/parentVault';

export type AddPasskeyResult = 'added' | 'unsupported';
export type PasskeySignInResult =
  { kind: 'signed-in'; link: ParentLink } | { kind: 'unsupported' } | { kind: 'failed' };

const prfInput = { prf: { eval: { first: PARENT_VAULT_PRF_SALT } } };

interface PrfResults {
  prf?: { results?: { first?: ArrayBuffer } };
}

const prfOutput = (results: object) => (results as PrfResults).prf?.results?.first ?? null;

/** The PRF output is the vault key; it must never reach the server. */
function withoutExtensionResults<T extends { clientExtensionResults: object }>(response: T): T {
  return { ...response, clientExtensionResults: {} };
}

export async function passkeysSupported(): Promise<boolean> {
  if (!browserSupportsWebAuthn()) return false;
  const capabilities = await (
    PublicKeyCredential as unknown as {
      getClientCapabilities?: () => Promise<Record<string, boolean>>;
    }
  )
    .getClientCapabilities?.()
    .catch(() => undefined);
  return capabilities?.['extension:prf'] ?? true;
}

async function prfFromNewPasskey(rpId: string, rawId: string): Promise<ArrayBuffer | null> {
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId,
      allowCredentials: [{ type: 'public-key', id: base64URLStringToBuffer(rawId) }],
      userVerification: 'preferred',
      extensions: prfInput,
    },
  })) as PublicKeyCredential | null;
  return credential ? prfOutput(credential.getClientExtensionResults()) : null;
}

export async function addPasskey({
  client,
  link,
}: {
  client: SyncClient;
  link: ParentLink;
}): Promise<AddPasskeyResult> {
  const { familyId, ownerToken } = link;
  const options = (await client.passkeyRegistrationOptions({
    familyId,
    ownerToken,
  })) as unknown as PublicKeyCredentialCreationOptionsJSON;
  const registration = await startRegistration({
    optionsJSON: { ...options, extensions: { ...options.extensions, ...prfInput } },
  });
  const secret =
    prfOutput(registration.clientExtensionResults) ??
    (await prfFromNewPasskey(options.rp.id ?? location.hostname, registration.rawId));
  if (!secret) return 'unsupported';

  await client.registerPasskey({
    familyId,
    ownerToken,
    response: withoutExtensionResults(registration),
    vault: await sealParentLink(link, secret),
  });
  return 'added';
}

export async function signInWithPasskey(client: SyncClient): Promise<PasskeySignInResult> {
  const options =
    (await client.passkeySignInOptions()) as unknown as PublicKeyCredentialRequestOptionsJSON;
  const authentication = await startAuthentication({
    optionsJSON: { ...options, extensions: { ...options.extensions, ...prfInput } },
  });
  const secret = prfOutput(authentication.clientExtensionResults);
  if (!secret) return { kind: 'unsupported' };

  const { vault } = await client.passkeySignIn({
    response: withoutExtensionResults(authentication),
  });
  const link = await openParentLink(vault, secret);
  return link ? { kind: 'signed-in', link } : { kind: 'failed' };
}

export function passkeyErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return 'The passkey prompt was closed. Try again when you are ready.';
  }
  if (name === 'InvalidStateError') return 'This device already has a passkey for this family.';
  return 'Something went wrong with the passkey. Try again in a moment.';
}
