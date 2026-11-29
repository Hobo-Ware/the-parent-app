import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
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
    parentOrigin: 'https://parents.example.com',
    signupProofBits: 0,
    webauthn: fakeWebAuthn,
  });
  const { familyId, ownerToken } = (await (
    await app.request('/families', { method: 'POST' })
  ).json()) as { familyId: string; ownerToken: string };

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
});
