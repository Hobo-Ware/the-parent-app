import { describe, expect, test } from 'bun:test';
import { createSyncClient, type SyncClient } from '@the-parent-app/api-client';
import { PARENT_LINK_VERSION, type ParentLink } from '@the-parent-app/core/parentLink';
import { PARENT_VAULT_PRF_SALT } from '@the-parent-app/core/parentVault';
import { createApp } from '@the-parent-app/sync-core/app';
import { createMemoryStore } from '@the-parent-app/sync-core/memoryStore';
import { openFamilyFromAccount, passkeyErrorMessage, saveFamilyToAccount } from './passkeys';

const hobopass = {
  async getSession(cookie: string | null) {
    const userId = cookie?.match(/sid=(\w+)/)?.[1];
    return userId ? { userId, email: null, emailVerified: true } : null;
  },
};

function server() {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.test',
    signupProofBits: 0,
    hobopass,
  });
  const browserOf = (user: string): SyncClient =>
    createSyncClient({
      baseUrl: '',
      fetch: async (input, init) =>
        app.request(input, { ...init, headers: { ...init?.headers, Cookie: `sid=${user}` } }),
    });
  return { browserOf };
}

async function familyOf(client: SyncClient): Promise<ParentLink> {
  const { familyId, ownerToken } = await client.createFamily();
  return { version: PARENT_LINK_VERSION, familyId, ownerToken, signingKey: 'sk', verifyKey: 'vk' };
}

const bytes = (...values: number[]) => new Uint8Array(values).buffer;
const PASSKEY_RAW_ID = bytes(1, 2, 3);

function fakeCredentials({
  rawId = PASSKEY_RAW_ID,
  prf = bytes(...new Array<number>(32).fill(7)),
}: { rawId?: ArrayBuffer; prf?: ArrayBuffer | null } = {}) {
  const asked: PublicKeyCredentialRequestOptions[] = [];
  const credentials = {
    async get(options?: CredentialRequestOptions) {
      asked.push(options?.publicKey as PublicKeyCredentialRequestOptions);
      return {
        rawId,
        getClientExtensionResults: () => (prf ? { prf: { results: { first: prf } } } : {}),
      } as unknown as PublicKeyCredential;
    },
  };
  return { credentials, asked };
}

describe('parent-web: account passkey vault', () => {
  test('should save the family from one browser and unlock it from a new one', async () => {
    const { browserOf } = server();
    const first = browserOf('alice');
    const link = await familyOf(first);
    const saving = fakeCredentials();

    expect(await saveFamilyToAccount({ client: first, link, credentials: saving.credentials })).toBe('saved');

    const opening = fakeCredentials();
    const result = await openFamilyFromAccount({ client: browserOf('alice'), credentials: opening.credentials });
    expect(result).toEqual({ kind: 'unlocked', link });
    expect(opening.asked).toHaveLength(1);
  });

  test('should ask the hobopass passkey for the vault key with the fixed salt', async () => {
    const { browserOf } = server();
    const client = browserOf('alice');
    const link = await familyOf(client);
    const saving = fakeCredentials();
    await saveFamilyToAccount({ client, link, credentials: saving.credentials });
    const opening = fakeCredentials();
    await openFamilyFromAccount({ client, credentials: opening.credentials });

    const [save] = saving.asked;
    expect(save?.rpId).toBe('hoboware.dev');
    expect(save?.allowCredentials).toEqual([]);
    expect(save?.extensions).toEqual({ prf: { eval: { first: PARENT_VAULT_PRF_SALT } } });

    const [open] = opening.asked;
    expect(open?.rpId).toBe('hoboware.dev');
    expect(open?.allowCredentials?.map((c) => new Uint8Array(c.id as ArrayBuffer))).toEqual([
      new Uint8Array([1, 2, 3]),
    ]);
  });

  test('should make the saving account the owner of the family', async () => {
    const { browserOf } = server();
    const link = await familyOf(browserOf('alice'));
    expect(await browserOf('alice').listVaults()).toEqual([]);

    await saveFamilyToAccount({ client: browserOf('alice'), link, credentials: fakeCredentials().credentials });
    expect(await browserOf('alice').listVaults()).toHaveLength(1);
    expect(await browserOf('bob').listVaults()).toEqual([]);
  });

  test('should not let another account save or open a family it does not own', async () => {
    const { browserOf } = server();
    const link = await familyOf(browserOf('alice'));
    await saveFamilyToAccount({ client: browserOf('alice'), link, credentials: fakeCredentials().credentials });

    expect(
      saveFamilyToAccount({ client: browserOf('bob'), link, credentials: fakeCredentials().credentials }),
    ).rejects.toMatchObject({ status: 409 });

    const bob = fakeCredentials();
    expect(await openFamilyFromAccount({ client: browserOf('bob'), credentials: bob.credentials })).toEqual({
      kind: 'no-vaults',
    });
    expect(bob.asked).toHaveLength(0);
  });

  test('should report unsupported when the passkey gives no PRF output', async () => {
    const { browserOf } = server();
    const client = browserOf('alice');
    const link = await familyOf(client);
    const noPrf = fakeCredentials({ prf: null });

    expect(await saveFamilyToAccount({ client, link, credentials: noPrf.credentials })).toBe('unsupported');
    expect(await client.listVaults()).toEqual([]);

    await saveFamilyToAccount({ client, link, credentials: fakeCredentials().credentials });
    expect(await openFamilyFromAccount({ client, credentials: noPrf.credentials })).toEqual({
      kind: 'unsupported',
    });
  });

  test('should fail to unlock with another passkey or another key', async () => {
    const { browserOf } = server();
    const client = browserOf('alice');
    const link = await familyOf(client);
    await saveFamilyToAccount({ client, link, credentials: fakeCredentials().credentials });

    const otherPasskey = fakeCredentials({ rawId: bytes(9, 9, 9) });
    expect(await openFamilyFromAccount({ client, credentials: otherPasskey.credentials })).toEqual({
      kind: 'failed',
    });
    const otherKey = fakeCredentials({ prf: bytes(...new Array<number>(32).fill(8)) });
    expect(await openFamilyFromAccount({ client, credentials: otherKey.credentials })).toEqual({
      kind: 'failed',
    });
  });

  test('should surface a closed passkey prompt so the recovery code stays the fallback', async () => {
    const { browserOf } = server();
    const client = browserOf('alice');
    const link = await familyOf(client);
    await saveFamilyToAccount({ client, link, credentials: fakeCredentials().credentials });
    const closed = {
      async get(): Promise<Credential | null> {
        throw new DOMException('closed', 'NotAllowedError');
      },
    };

    const failure = await openFamilyFromAccount({ client, credentials: closed }).catch((e: unknown) => e);
    expect(passkeyErrorMessage(failure)).toBe('The passkey prompt was closed. Try again when you are ready.');
    expect(passkeyErrorMessage(new Error('boom'))).toBe('Something went wrong with the passkey. Try again in a moment.');
  });
});
