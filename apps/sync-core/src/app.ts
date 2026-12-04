/**
 * Sync Core HTTP app. A thin relay: it stores and serves signed whitelist
 * bundles and manages families + paired devices. It holds no business rules
 * those live in @the-parent-app/core on the client. Handlers extract, validate,
 * call the store, and respond. See .agents/rules/backend.md.
 */
import { Hono, type Context } from 'hono';
import { verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { cors } from 'hono/cors';
import { generateDeviceToken, createDeviceGrant } from '@the-parent-app/core/pairing';
import {
  CreateAccessRequestSchema,
  CreateFamilyRequestSchema,
  DecideAccessRequestSchema,
  PushBundleRequestSchema,
  type AccessRequest,
} from '@the-parent-app/sync-protocol/messages';
import { SIGNUP_PROOF_BITS } from '@the-parent-app/core/signupProof';
import { lookupYouTube, type UpstreamFetch } from './lookupYouTube';
import { createChallengeSigner } from './challengeSigner';
import { type EmailSender } from './EmailSender';
import { registerEmailRoutes } from './emailRoutes';
import { registerPasskeyRoutes, type WebAuthnVerifier } from './passkeyRoutes';
import { createPushNotifier } from './pushNotifier';
import { registerPushRoutes } from './pushRoutes';
import { registerDeviceRoutes } from './deviceRoutes';
import { registerWatchTimeRoutes } from './watchTimeRoutes';
import { createSignupChallenger } from './signupChallenge';
import { type Device, type Family, type FamilyStore } from './store';
import { utcDay } from './utcDay';
import { type VapidKeys } from './vapid';

const MAX_PENDING_REQUESTS = 50;
const REQUEST_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export interface AppConfig {
  readonly store: FamilyStore;
  readonly syncEndpoint: string;
  /**
   * Gates family creation on a public deployment - without it, anyone who finds
   * the URL can create rows against the account's quota. Left unset for local and
   * self-host runs, where the network is the boundary.
   */
  readonly signupSecret?: string;
  /** Proof-of-work difficulty for new families; 0 turns the check off. */
  readonly signupProofBits?: number;
  /** HMAC key for sign-up and passkey challenges. Every instance serving the API must share it. */
  readonly challengeKey?: string;
  /**
   * Origins the parent web app is served from, primary first. A passkey is bound to the
   * host it was made on, so every host parents have used must stay listed.
   */
  readonly parentOrigins?: readonly [string, ...string[]];
  readonly webauthn?: WebAuthnVerifier;
  /** Resolves false when this client has opened too many families lately. */
  readonly limitSignup?: (clientKey: string) => Promise<boolean>;
  /** Without a sender the email routes answer 503; self-host never has one. */
  readonly emailSender?: EmailSender;
  /** Resolves false when this client has asked for too many email codes lately. */
  readonly limitEmailCode?: (clientKey: string) => Promise<boolean>;
  /** Without VAPID keys push notifications are off and the parent app hides the switch. */
  readonly vapid?: VapidKeys;
  /** Lets local runs and tests point a subscription at an http loopback push endpoint. */
  readonly allowLoopbackPush?: boolean;
  readonly now?: () => number;
  readonly fetchUpstream?: UpstreamFetch;
  readonly fetchPush?: UpstreamFetch;
}

function bearer(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

export function createApp({
  store,
  syncEndpoint,
  signupSecret,
  signupProofBits = SIGNUP_PROOF_BITS,
  challengeKey = generateDeviceToken(),
  parentOrigins = [new URL(syncEndpoint).origin],
  webauthn = {
    verifyRegistration: verifyRegistrationResponse,
    verifyAuthentication: verifyAuthenticationResponse,
  },
  limitSignup,
  emailSender,
  limitEmailCode,
  vapid,
  allowLoopbackPush = false,
  now = () => Date.now(),
  fetchUpstream = (url, init) => fetch(url, init),
  fetchPush = (url, init) => fetch(url, init),
}: AppConfig): Hono {
  const app = new Hono();
  const signer = createChallengeSigner(challengeKey);
  const challenger = createSignupChallenger({ signer, bits: signupProofBits });

  // Allow the browser parent app (a different origin) to call the API.
  app.use('*', cors({ origin: '*', allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));

  async function signupFamilyId(body: unknown): Promise<string | null> {
    if (signupProofBits === 0) return crypto.randomUUID();
    const parsed = CreateFamilyRequestSchema.safeParse(body);
    if (!parsed.success) return null;
    return challenger.redeem({ ...parsed.data, nowMs: now() });
  }

  async function requireOwner(familyId: string, authHeader: string | undefined) {
    const family = await store.getFamily(familyId);
    if (!family) return { error: 'family not found', status: 404 as const };
    const token = bearer(authHeader);
    if (!token || token !== family.ownerToken) {
      return { error: 'owner authorization required', status: 401 as const };
    }
    return { family };
  }

  async function requireDevice(familyId: string, authHeader: string | undefined) {
    const family = await store.getFamily(familyId);
    if (!family) return { error: 'family not found', status: 404 as const };
    const token = bearer(authHeader);
    const device = token ? await store.findDevice(familyId, token) : null;
    if (!device || device.revoked) {
      return { error: 'valid device pairing required', status: 403 as const };
    }
    const today = utcDay(now());
    if (device.lastSeenDay !== today) {
      await store.markDeviceSeen({ familyId, token: device.token, deviceId: crypto.randomUUID(), day: today });
    }
    return { device };
  }

  const pushNotifier = vapid ? createPushNotifier({ store, vapid, fetch: fetchPush, now }) : null;

  // Workers stops the isolate once the response is out unless the work is handed
  // to waitUntil; Bun and tests have no execution context, so the promise just runs on.
  function inBackground(c: Context, task: Promise<void>) {
    const settled = task.catch(() => undefined);
    try {
      c.executionCtx.waitUntil(settled);
    } catch {
      return;
    }
  }

  registerPasskeyRoutes({
    app,
    store,
    signer,
    origins: parentOrigins,
    now,
    requireOwner,
    webauthn,
  });

  registerPushRoutes({
    app,
    store,
    publicKey: vapid?.publicKey,
    allowLoopbackHttp: allowLoopbackPush,
    now,
    requireOwner,
  });

  registerEmailRoutes({ app, store, sender: emailSender, limitEmailCode, now, requireOwner });

  registerWatchTimeRoutes({ app, store, now, requireOwner, requireDevice });
  registerDeviceRoutes({ app, store, requireOwner, requireDevice });

  app.get('/families/challenge', async (c) =>
    c.json({
      challenge: await challenger.issue(now()),
      bits: signupProofBits,
      inviteRequired: Boolean(signupSecret),
    }),
  );

  // Create a family. Returns the owner token used to authorize curation.
  app.post('/families', async (c) => {
    if (signupSecret && bearer(c.req.header('Authorization')) !== signupSecret) {
      return c.json({ error: 'family creation is restricted' }, 401);
    }

    const clientKey = c.req.header('CF-Connecting-IP');
    if (limitSignup && clientKey && !(await limitSignup(clientKey))) {
      return c.json({ error: 'too many new families from this network, try again later' }, 429);
    }

    const familyId = await signupFamilyId(await c.req.json().catch(() => null));
    if (!familyId) return c.json({ error: 'sign-up check failed, reload and try again' }, 403);
    if (await store.getFamily(familyId)) return c.json({ error: 'challenge already used' }, 409);

    const family: Family = { id: familyId, ownerToken: generateDeviceToken() };
    await store.createFamily(family);
    return c.json({ familyId: family.id, ownerToken: family.ownerToken }, 201);
  });

  // Confirm a family still exists (owner only), so a restored curator session can
  // tell a persisted identity from a stale one instead of pushing into the void.
  app.get('/families/:id', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    return c.json({ familyId });
  });

  // Pair a child device (owner only). Returns the payload a parent encodes as QR.
  app.post('/families/:id/devices', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const device: Device = { familyId, token: generateDeviceToken(), revoked: false };
    await store.addDevice(device);
    return c.json(
      createDeviceGrant({ familyId, deviceToken: device.token, syncEndpoint }),
      201,
    );
  });

  // Push the latest signed whitelist bundle (owner only).
  app.put('/families/:id/bundle', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = PushBundleRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid bundle payload' }, 400);

    await store.putBundle(familyId, parsed.data.signedBundle);
    return c.body(null, 204);
  });

  // Pull the latest signed bundle (paired device only).
  app.get('/families/:id/bundle', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const signedBundle = await store.getBundle(familyId);
    return c.json({ signedBundle });
  });

  // The same signed bundle for the owner, so a newly linked parent browser can
  // restore the whitelist without holding a device token.
  app.get('/families/:id/bundle/owner', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const signedBundle = await store.getBundle(familyId);
    return c.json({ signedBundle });
  });

  const pruneExpiredRequests = () => store.pruneRequests(now() - REQUEST_RETENTION_MS);

  // A paired device asks for something; the parent decides. Never grants playback.
  app.post('/families/:id/requests', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = CreateAccessRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid request payload' }, 400);
    const { target, refId } = parsed.data;

    const existing = await store.findRequestByRef(familyId, target, refId);
    if (existing) return c.json({ request: existing }, 200);

    if ((await store.countPendingRequests(familyId)) >= MAX_PENDING_REQUESTS) {
      return c.json({ error: 'too many pending requests' }, 429);
    }

    const request: AccessRequest = {
      id: crypto.randomUUID(),
      ...parsed.data,
      status: 'pending',
      createdAtMs: now(),
    };
    const stored = await store.createRequest({
      familyId,
      deviceToken: auth.device.token,
      request,
    });
    if (stored.created && pushNotifier) {
      inBackground(c, pushNotifier.notifyNewRequest({ familyId, request: stored.request }));
    }
    return c.json({ request: stored.request }, stored.created ? 201 : 200);
  });

  app.get('/families/:id/my-requests', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireDevice(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await pruneExpiredRequests();
    return c.json({ requests: await store.listDeviceRequests(familyId, auth.device.token) });
  });

  app.get('/families/:id/requests', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await pruneExpiredRequests();
    return c.json({ requests: await store.listRequests(familyId) });
  });

  app.patch('/families/:id/requests/:requestId', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = DecideAccessRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid decision payload' }, 400);

    const request = await store.decideRequest({
      familyId,
      id: c.req.param('requestId'),
      status: parsed.data.status,
      decidedAtMs: now(),
    });
    if (!request) return c.json({ error: 'request not found' }, 404);
    return c.json({ request });
  });

  app.delete('/families/:id/requests/:requestId', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await store.deleteRequest(familyId, c.req.param('requestId'));
    return c.body(null, 204);
  });

  app.get('/families/:id/lookup', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const url = c.req.query('url');
    if (!url) return c.json({ error: 'url is required' }, 400);

    const found = await lookupYouTube({ fetch: fetchUpstream, url });
    if (!found) return c.json({ error: 'nothing could be resolved from that link' }, 422);
    return c.json(found);
  });

  return app;
}
