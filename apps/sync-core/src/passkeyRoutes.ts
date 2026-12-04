import { type Context, type Hono } from 'hono';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import {
  PasskeySignInRequestSchema,
  RegisterPasskeyRequestSchema,
} from '@the-parent-app/sync-protocol/messages';
import { fromBase64Url, toBase64Url } from './base64Url';
import { type ChallengeSigner } from './challengeSigner';
import { type RequireOwner } from './RequireOwner';
import { type FamilyStore } from './store';

const MAX_PASSKEYS_PER_FAMILY = 20;
const SIGN_IN = 'passkey-sign-in';
const registerPurpose = (familyId: string) => `passkey-register:${familyId}`;

export type WebAuthnVerifier = {
  verifyRegistration: typeof verifyRegistrationResponse;
  verifyAuthentication: typeof verifyAuthenticationResponse;
};

/** WebAuthn hands the challenge back base64url-encoded; ours is the UTF-8 of the signed string. */
const decodeChallenge = (encoded: string) => new TextDecoder().decode(fromBase64Url(encoded));

export function registerPasskeyRoutes({
  app,
  store,
  signer,
  origins,
  now,
  requireOwner,
  webauthn,
}: {
  app: Hono;
  store: FamilyStore;
  signer: ChallengeSigner;
  origins: readonly [string, ...string[]];
  now: () => number;
  requireOwner: RequireOwner;
  webauthn: WebAuthnVerifier;
}): void {
  const relyingParty = (c: Context) => {
    const asked = c.req.header('Origin') ?? new URL(c.req.url).origin;
    const origin = origins.find((allowed) => allowed === asked) ?? origins[0];
    return { origin, rpID: new URL(origin).hostname };
  };
  const expectedChallenge = (purpose: string) => async (encoded: string) => {
    try {
      return (await signer.verify(decodeChallenge(encoded), purpose, now())) !== null;
    } catch {
      return false;
    }
  };

  app.post('/families/:id/passkeys/options', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const existing = await store.listPasskeyIds(familyId);
    return c.json(
      await generateRegistrationOptions({
        rpName: 'The Parent App',
        rpID: relyingParty(c).rpID,
        userName: 'Parent',
        userDisplayName: 'Parent',
        userID: new TextEncoder().encode(familyId),
        challenge: await signer.issue(registerPurpose(familyId), now()),
        attestationType: 'none',
        excludeCredentials: existing.map((id) => ({ id })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
      }),
    );
  });

  app.post('/families/:id/passkeys', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = RegisterPasskeyRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid passkey payload' }, 400);
    if ((await store.listPasskeyIds(familyId)).length >= MAX_PASSKEYS_PER_FAMILY) {
      return c.json({ error: 'this family has too many passkeys' }, 409);
    }

    const { origin, rpID } = relyingParty(c);
    const result = await webauthn
      .verifyRegistration({
        response: parsed.data.response as unknown as RegistrationResponseJSON,
        expectedChallenge: expectedChallenge(registerPurpose(familyId)),
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: false,
      })
      .catch(() => null);
    if (!result?.verified) return c.json({ error: 'passkey could not be verified' }, 400);

    const { credential } = result.registrationInfo;
    if (await store.findPasskey(credential.id)) {
      return c.json({ error: 'passkey already registered' }, 409);
    }
    await store.addPasskey({
      credentialId: credential.id,
      familyId,
      publicKey: toBase64Url(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports ?? [],
      vault: parsed.data.vault,
      createdAtMs: now(),
    });
    return c.body(null, 201);
  });

  app.get('/families/sign-in/options', async (c) =>
    c.json(
      await generateAuthenticationOptions({
        rpID: relyingParty(c).rpID,
        challenge: await signer.issue(SIGN_IN, now()),
        userVerification: 'preferred',
      }),
    ),
  );

  app.post('/families/sign-in', async (c) => {
    const parsed = PasskeySignInRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid sign-in payload' }, 400);

    const passkey = await store.findPasskey(parsed.data.response.id);
    if (!passkey) return c.json({ error: 'this passkey is not known here' }, 401);

    const { origin, rpID } = relyingParty(c);
    const result = await webauthn
      .verifyAuthentication({
        response: parsed.data.response as unknown as AuthenticationResponseJSON,
        expectedChallenge: expectedChallenge(SIGN_IN),
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: passkey.credentialId,
          publicKey: fromBase64Url(passkey.publicKey),
          counter: passkey.counter,
          transports: passkey.transports as AuthenticatorTransport[],
        },
        requireUserVerification: false,
      })
      .catch(() => null);
    if (!result?.verified) return c.json({ error: 'passkey could not be verified' }, 401);
    if (!(await store.getFamily(passkey.familyId))) {
      return c.json({ error: 'family not found' }, 404);
    }

    await store.updatePasskeyCounter(passkey.credentialId, result.authenticationInfo.newCounter);
    return c.json({ familyId: passkey.familyId, vault: passkey.vault });
  });
}
