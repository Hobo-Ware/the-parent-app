import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { createTestFamily } from './createTestFamily';
import { createMemoryStore } from './memoryStore';
import { type WebAuthnVerifier } from './passkeyRoutes';

interface FakeResponse {
  id: string;
  challenge: string;
}

type ChallengeCheck = (challenge: string) => Promise<boolean>;

const fakeWebAuthn = {
  async verifyRegistration({
    response,
    expectedChallenge,
  }: {
    response: FakeResponse;
    expectedChallenge: ChallengeCheck;
  }) {
    if (!(await expectedChallenge(response.challenge))) return { verified: false };
    return {
      verified: true,
      registrationInfo: {
        credential: {
          id: response.id,
          publicKey: new Uint8Array([1, 2, 3]),
          counter: 0,
          transports: ['internal'],
        },
      },
    };
  },
  async verifyAuthentication({
    response,
    expectedChallenge,
  }: {
    response: FakeResponse;
    expectedChallenge: ChallengeCheck;
  }) {
    if (!(await expectedChallenge(response.challenge))) return { verified: false };
    return { verified: true, authenticationInfo: { newCounter: 5 } };
  },
} as unknown as WebAuthnVerifier;

const json = (body: unknown, token?: string) => ({
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  body: JSON.stringify(body),
});

async function setup() {
  const app = createApp({
    store: createMemoryStore(),
    syncEndpoint: 'https://sync.example.com',
    parentOrigins: ['https://parents.example.com', 'https://old-parents.example.com'],
    signupProofBits: 0,
    webauthn: fakeWebAuthn,
  });
  const { familyId, ownerToken } = await createTestFamily(app);

  const registerOptions = async () =>
    (await (
      await app.request(`/families/${familyId}/passkeys/options`, json({}, ownerToken))
    ).json()) as { challenge: string; rp: { id: string } };
  const register = (id: string, challenge: string, vault = `v1.sealed-${id}`) =>
    app.request(
      `/families/${familyId}/passkeys`,
      json({ response: { id, challenge }, vault }, ownerToken),
    );
  const signInChallenge = async () =>
    ((await (await app.request('/families/sign-in/options')).json()) as { challenge: string })
      .challenge;
  const signIn = (id: string, challenge: string) =>
    app.request('/families/sign-in', json({ response: { id, challenge } }));

  return { app, familyId, ownerToken, registerOptions, register, signInChallenge, signIn };
}

describe('sync-core: passkey routes', () => {
  test('should only hand registration options to the family owner', async () => {
    const { app, familyId, registerOptions } = await setup();
    expect((await app.request(`/families/${familyId}/passkeys/options`, json({}))).status).toBe(
      401,
    );
    expect((await registerOptions()).rp.id).toBe('parents.example.com');
  });

  test('should register a passkey once, for a challenge this server issued', async () => {
    const { register, registerOptions } = await setup();
    expect((await register('cred-1', 'forged')).status).toBe(400);

    const { challenge } = await registerOptions();
    expect((await register('cred-1', challenge, 'plain text')).status).toBe(400);
    expect((await register('cred-1', challenge)).status).toBe(201);
    expect((await register('cred-1', (await registerOptions()).challenge)).status).toBe(409);
  });

  test('should sign in with a registered passkey and return its sealed vault', async () => {
    const { familyId, register, registerOptions, signInChallenge, signIn } = await setup();
    await register('cred-1', (await registerOptions()).challenge);

    expect((await signIn('cred-unknown', await signInChallenge())).status).toBe(401);
    const res = await signIn('cred-1', await signInChallenge());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ familyId, vault: 'v1.sealed-cred-1' });
  });

  test('should not accept a registration challenge for sign-in', async () => {
    const { register, registerOptions, signIn } = await setup();
    const { challenge } = await registerOptions();
    await register('cred-1', challenge);
    expect((await signIn('cred-1', challenge)).status).toBe(401);
  });

  test('should bind passkeys to the listed host the request came from', async () => {
    const { app, familyId, ownerToken } = await setup();
    const optionsFrom = async (origin: string) => {
      const init = json({}, ownerToken);
      const res = await app.request(`/families/${familyId}/passkeys/options`, {
        ...init,
        headers: { ...init.headers, Origin: origin },
      });
      return ((await res.json()) as { rp: { id: string } }).rp.id;
    };
    expect(await optionsFrom('https://old-parents.example.com')).toBe('old-parents.example.com');
    expect(await optionsFrom('https://parents.example.com')).toBe('parents.example.com');
    expect(await optionsFrom('https://evil.example.com')).toBe('parents.example.com');

    const signInRpId = async (origin: string) =>
      (
        (await (
          await app.request('/families/sign-in/options', {
            headers: { Origin: origin },
          })
        ).json()) as { rpId: string }
      ).rpId;
    expect(await signInRpId('https://old-parents.example.com')).toBe('old-parents.example.com');
    expect(await signInRpId('https://evil.example.com')).toBe('parents.example.com');
  });

  test('should verify a sign-in against the host it came from', async () => {
    const seen: { origin: unknown; rpID: unknown }[] = [];
    const app = createApp({
      store: createMemoryStore(),
      syncEndpoint: 'https://sync.example.com',
      parentOrigins: ['https://parents.example.com', 'https://old-parents.example.com'],
      signupProofBits: 0,
      webauthn: {
        ...fakeWebAuthn,
        verifyAuthentication: (async (args: { expectedOrigin: unknown; expectedRPID: unknown }) => {
          seen.push({ origin: args.expectedOrigin, rpID: args.expectedRPID });
          return { verified: false };
        }) as unknown as WebAuthnVerifier['verifyAuthentication'],
      },
    });
    const { familyId, ownerToken } = await createTestFamily(app);
    const options = (await (
      await app.request(`/families/${familyId}/passkeys/options`, json({}, ownerToken))
    ).json()) as { challenge: string };
    await app.request(
      `/families/${familyId}/passkeys`,
      json(
        {
          response: { id: 'cred-1', challenge: options.challenge },
          vault: 'v1.sealed',
        },
        ownerToken,
      ),
    );
    const init = json({ response: { id: 'cred-1', challenge: 'x' } });
    await app.request('/families/sign-in', {
      ...init,
      headers: { ...init.headers, Origin: 'https://old-parents.example.com' },
    });
    expect(seen).toEqual([
      {
        origin: 'https://old-parents.example.com',
        rpID: 'old-parents.example.com',
      },
    ]);
  });
});
