import { describe, expect, test } from 'bun:test';
import { CODE_TTL_MS, RESEND_COOLDOWN_MS } from '@the-parent-app/core/familyContact';
import { createApp } from './app';
import { createTestFamily } from './createTestFamily';
import { type EmailMessage, type EmailSender } from './EmailSender';
import { createMemoryStore } from './memoryStore';

const ADDRESS = 'user@example.com';

const call = (method: string, body?: unknown, token?: string) => ({
  method,
  headers: {
    'content-type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

async function setup({
  withSender = true,
  limitEmailCode,
  sendFails = false,
}: {
  withSender?: boolean;
  limitEmailCode?: (key: string) => Promise<boolean>;
  sendFails?: boolean;
} = {}) {
  let nowMs = 1_000_000;
  const sent: EmailMessage[] = [];
  const sender: EmailSender = {
    async send(message) {
      if (sendFails) throw new Error('provider down');
      sent.push(message);
    },
  };
  const store = createMemoryStore();
  const app = createApp({
    store,
    syncEndpoint: 'https://sync.example.com',
    signupProofBits: 0,
    emailSender: withSender ? sender : undefined,
    limitEmailCode,
    now: () => nowMs,
  });
  const { familyId, ownerToken } = await createTestFamily(app);
  const other = await createTestFamily(app);

  const path = (suffix = '') => `/families/${familyId}/email${suffix}`;
  const lastCode = () => /\b(\d{6})\b/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';
  const request = (method: string, suffix: string, body?: unknown, token: string | null = ownerToken) =>
    app.request(path(suffix), call(method, body, token ?? undefined));
  const verify = (code: string, email = ADDRESS) => request('POST', '/verify', { email, code });
  const verifyAddress = async () => {
    await request('POST', '', { email: ADDRESS });
    return verify(lastCode());
  };

  return {
    app,
    store,
    familyId,
    ownerToken,
    other,
    sent,
    path,
    request,
    verify,
    verifyAddress,
    lastCode,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
}

describe('sync-core: family email routes', () => {
  describe('owner check', () => {
    test('should answer 401 without a token or with the wrong token on every route', async () => {
      const { request, other } = await setup();
      const calls: Array<[string, string, unknown]> = [
        ['GET', '', undefined],
        ['POST', '', { email: ADDRESS }],
        ['POST', '/verify', { email: ADDRESS, code: '123456' }],
        ['PATCH', '/consent', { newsOptIn: true }],
        ['DELETE', '', undefined],
      ];
      for (const [method, suffix, body] of calls) {
        expect((await request(method, suffix, body, null)).status).toBe(401);
        expect((await request(method, suffix, body, other.ownerToken)).status).toBe(401);
      }
    });

    test('should answer 404 for an unknown family', async () => {
      const { app, ownerToken } = await setup();
      expect((await app.request('/families/nope/email', call('GET', undefined, ownerToken))).status).toBe(404);
    });
  });

  describe('without a sender', () => {
    test('should answer 503 to the routes that send or verify, and to a read with nothing stored', async () => {
      const { request, sent } = await setup({ withSender: false });
      expect((await request('GET', '')).status).toBe(503);
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(503);
      expect((await request('POST', '/verify', { email: ADDRESS, code: '123456' })).status).toBe(503);
      expect(sent).toHaveLength(0);
    });

    test('should still let a parent withdraw consent and delete what is stored', async () => {
      const { app, store, familyId, ownerToken } = await setup({ withSender: false });
      await store.putFamilyContact(familyId, {
        email: ADDRESS,
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 1,
        newsOptIn: true,
        newsOptInChangedAtMs: 1,
        pending: null,
      });
      const send = (method: string, suffix: string, body?: unknown) =>
        app.request(`/families/${familyId}/email${suffix}`, call(method, body, ownerToken));
      expect(await (await send('GET', '')).json()).toMatchObject({ email: ADDRESS });
      expect((await send('PATCH', '/consent', { newsOptIn: false })).status).toBe(200);
      expect(await (await send('DELETE', '')).json()).toEqual({
        email: null,
        verified: false,
        recoveryOptIn: false,
        newsOptIn: false,
      });
    });
  });

  describe('GET', () => {
    test('should start empty with both consents off', async () => {
      const { request } = await setup();
      const res = await request('GET', '');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        email: null,
        verified: false,
        recoveryOptIn: false,
        newsOptIn: false,
      });
    });
  });

  describe('send a code', () => {
    test('should answer 202, email a 6-digit code and keep the address unstored until verified', async () => {
      const { request, sent, lastCode } = await setup();
      const res = await request('POST', '', { email: '  User@Example.com ' });
      expect(res.status).toBe(202);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.to).toBe(ADDRESS);
      expect(lastCode()).toMatch(/^\d{6}$/);
      expect(await (await request('GET', '')).json()).toMatchObject({ email: null, verified: false });
    });

    test('should reject an invalid address and a bad body with 400 and send nothing', async () => {
      const { request, sent } = await setup();
      expect((await request('POST', '', { email: 'not-an-address' })).status).toBe(400);
      expect((await request('POST', '', {})).status).toBe(400);
      expect((await request('POST', '', { email: `${ADDRESS}\r\nBcc: x@example.com` })).status).toBe(400);
      expect(sent).toHaveLength(0);
    });

    test('should answer 429 inside the resend cooldown and allow a new code after it', async () => {
      const { request, sent, advance } = await setup();
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(202);
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(429);
      expect(sent).toHaveLength(1);
      advance(RESEND_COOLDOWN_MS);
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(202);
      expect(sent).toHaveLength(2);
    });

    test('should answer 429 when the network limiter refuses and send nothing', async () => {
      const keys: string[] = [];
      const { app, familyId, ownerToken, sent } = await setup({
        limitEmailCode: async (key) => {
          keys.push(key);
          return false;
        },
      });
      const res = await app.request(`/families/${familyId}/email`, {
        ...call('POST', { email: ADDRESS }, ownerToken),
        headers: { ...call('POST', {}, ownerToken).headers, 'CF-Connecting-IP': '203.0.113.7' },
      });
      expect(res.status).toBe(429);
      expect(keys).toEqual(['email-code:203.0.113.7']);
      expect(sent).toHaveLength(0);
    });

    test('should answer 502 and keep no code when the provider fails', async () => {
      const { request, verify } = await setup({ sendFails: true });
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(502);
      expect((await verify('123456')).status).toBe(400);
      expect((await request('POST', '', { email: ADDRESS })).status).toBe(502);
    });
  });

  describe('verify', () => {
    test('should store the address on the right code and leave both consents off', async () => {
      const { request, verifyAddress } = await setup();
      const res = await verifyAddress();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        email: ADDRESS,
        verified: true,
        recoveryOptIn: false,
        newsOptIn: false,
      });
      expect(await (await request('GET', '')).json()).toMatchObject({ email: ADDRESS, verified: true });
    });

    test('should answer 400 to a wrong code and keep the address unstored', async () => {
      const { request, verify, lastCode } = await setup();
      await request('POST', '', { email: ADDRESS });
      const wrong = lastCode() === '000000' ? '000001' : '000000';
      expect((await verify(wrong)).status).toBe(400);
      expect(await (await request('GET', '')).json()).toMatchObject({ email: null });
      expect((await verify(lastCode())).status).toBe(200);
    });

    test('should answer 400 for the right code sent to a different address', async () => {
      const { request, verify, lastCode } = await setup();
      await request('POST', '', { email: ADDRESS });
      expect((await verify(lastCode(), 'someone-else@example.com')).status).toBe(400);
    });

    test('should answer 400 for the right code after it expired', async () => {
      const { request, verify, lastCode, advance } = await setup();
      await request('POST', '', { email: ADDRESS });
      advance(CODE_TTL_MS);
      expect((await verify(lastCode())).status).toBe(400);
    });

    test('should answer 400 when no code was ever sent', async () => {
      const { verify } = await setup();
      expect((await verify('123456')).status).toBe(400);
    });

    test('should lock the code after five wrong guesses, even for the right one', async () => {
      const { request, verify, lastCode } = await setup();
      await request('POST', '', { email: ADDRESS });
      const right = lastCode();
      const wrong = right === '000000' ? '000001' : '000000';
      for (let i = 0; i < 5; i++) expect((await verify(wrong)).status).toBe(400);
      expect((await verify(right)).status).toBe(400);
    });

    test('should not accept a code used once a second time for another address', async () => {
      const { verifyAddress, verify, lastCode } = await setup();
      await verifyAddress();
      expect((await verify(lastCode())).status).toBe(400);
    });

    test('should answer 400 to a malformed body', async () => {
      const { request } = await setup();
      expect((await request('POST', '/verify', { email: ADDRESS })).status).toBe(400);
    });

    test('should not let another family use a code sent to this one', async () => {
      const { app, request, other, lastCode } = await setup();
      await request('POST', '', { email: ADDRESS });
      const res = await app.request(
        `/families/${other.familyId}/email/verify`,
        call('POST', { email: ADDRESS, code: lastCode() }, other.ownerToken),
      );
      expect(res.status).toBe(400);
    });
  });

  describe('consent', () => {
    test('should answer 409 without a verified address, even with a code pending', async () => {
      const { request } = await setup();
      expect((await request('PATCH', '/consent', { recoveryOptIn: true })).status).toBe(409);
      await request('POST', '', { email: ADDRESS });
      expect((await request('PATCH', '/consent', { recoveryOptIn: true })).status).toBe(409);
    });

    test('should change the two consents separately', async () => {
      const { request, verifyAddress } = await setup();
      await verifyAddress();
      expect(await (await request('PATCH', '/consent', { recoveryOptIn: true })).json()).toEqual({
        email: ADDRESS,
        verified: true,
        recoveryOptIn: true,
        newsOptIn: false,
      });
      expect(await (await request('PATCH', '/consent', { newsOptIn: true })).json()).toMatchObject({
        recoveryOptIn: true,
        newsOptIn: true,
      });
      expect(await (await request('PATCH', '/consent', { recoveryOptIn: false })).json()).toMatchObject({
        recoveryOptIn: false,
        newsOptIn: true,
      });
    });

    test('should stamp the time of each change on the stored row', async () => {
      const { request, verifyAddress, store, familyId, advance } = await setup();
      await verifyAddress();
      advance(1000);
      await request('PATCH', '/consent', { newsOptIn: true });
      const stored = await store.getFamilyContact(familyId);
      expect(stored?.newsOptInChangedAtMs).toBe(1_001_000);
      expect(stored?.recoveryOptInChangedAtMs).toBeNull();
    });

    test('should answer 400 to an empty or non-boolean patch', async () => {
      const { request, verifyAddress } = await setup();
      await verifyAddress();
      expect((await request('PATCH', '/consent', {})).status).toBe(400);
      expect((await request('PATCH', '/consent', { newsOptIn: 'yes' })).status).toBe(400);
    });

    test('should switch both consents off when a different address is verified', async () => {
      const { request, verify, verifyAddress, lastCode, advance } = await setup();
      await verifyAddress();
      await request('PATCH', '/consent', { recoveryOptIn: true, newsOptIn: true });
      advance(RESEND_COOLDOWN_MS);
      await request('POST', '', { email: 'new@example.com' });
      const res = await verify(lastCode(), 'new@example.com');
      expect(await res.json()).toEqual({
        email: 'new@example.com',
        verified: true,
        recoveryOptIn: false,
        newsOptIn: false,
      });
    });

    test('should keep the verified address and consents while a replacement is pending', async () => {
      const { request, verifyAddress, advance } = await setup();
      await verifyAddress();
      await request('PATCH', '/consent', { recoveryOptIn: true });
      advance(RESEND_COOLDOWN_MS);
      await request('POST', '', { email: 'new@example.com' });
      expect(await (await request('GET', '')).json()).toEqual({
        email: ADDRESS,
        verified: true,
        recoveryOptIn: true,
        newsOptIn: false,
      });
    });
  });

  describe('delete', () => {
    test('should clear the address and both consents in one write', async () => {
      const { request, verifyAddress, store, familyId } = await setup();
      await verifyAddress();
      await request('PATCH', '/consent', { recoveryOptIn: true, newsOptIn: true });
      const res = await request('DELETE', '');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        email: null,
        verified: false,
        recoveryOptIn: false,
        newsOptIn: false,
      });
      expect(await store.getFamilyContact(familyId)).toBeNull();
      expect(await (await request('GET', '')).json()).toEqual({
        email: null,
        verified: false,
        recoveryOptIn: false,
        newsOptIn: false,
      });
    });

    test('should drop a pending code so it cannot be verified afterwards', async () => {
      const { request, verify, lastCode } = await setup();
      await request('POST', '', { email: ADDRESS });
      await request('DELETE', '');
      expect((await verify(lastCode())).status).toBe(400);
    });

    test('should leave another family contact alone', async () => {
      const { app, request, verifyAddress, other, store } = await setup();
      await verifyAddress();
      await store.putFamilyContact(other.familyId, {
        email: 'kept@example.com',
        recoveryOptIn: true,
        recoveryOptInChangedAtMs: 1,
        newsOptIn: false,
        newsOptInChangedAtMs: null,
        pending: null,
      });
      await request('DELETE', '');
      expect(
        (await app.request(`/families/${other.familyId}/email`, call('GET', undefined, other.ownerToken))).status,
      ).toBe(200);
      expect((await store.getFamilyContact(other.familyId))?.email).toBe('kept@example.com');
    });
  });
});
