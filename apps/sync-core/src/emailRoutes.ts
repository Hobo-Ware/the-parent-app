import { type Hono } from 'hono';
import {
  MAX_CODE_ATTEMPTS,
  applyConsent,
  contactView,
  emptyContact,
  startEmailVerification,
  verifyEmailCode,
} from '@the-parent-app/core/familyContact';
import { normalizeEmail } from '@the-parent-app/core/normalizeEmail';
import { generateVerificationCode, hashVerificationCode } from '@the-parent-app/core/verificationCode';
import {
  FamilyEmailConsentRequestSchema,
  FamilyEmailRequestSchema,
  VerifyFamilyEmailRequestSchema,
} from '@the-parent-app/sync-protocol/messages';
import { type EmailSender } from './EmailSender';
import { type RequireOwner } from './RequireOwner';
import { type FamilyStore } from './store';

const NOT_SET_UP = 'email is not set up on this server';
const BAD_CODE = 'that code is wrong or has expired';

const codeMessage = (code: string) => ({
  subject: 'Your The Parent App code',
  text: `Your code is ${code}. It works for 10 minutes. If you did not ask for it, ignore this email.`,
});

export function registerEmailRoutes({
  app,
  store,
  sender,
  limitEmailCode,
  now,
  requireOwner,
}: {
  app: Hono;
  store: FamilyStore;
  /** Undefined when this server cannot send email, which turns sending off. */
  sender: EmailSender | undefined;
  /** Resolves false when this client has asked for too many codes lately. */
  limitEmailCode: ((clientKey: string) => Promise<boolean>) | undefined;
  now: () => number;
  requireOwner: RequireOwner;
}): void {
  app.get('/families/:id/email', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const contact = await store.getFamilyContact(familyId);
    if (!sender && !contact?.email) return c.json({ error: NOT_SET_UP }, 503);
    return c.json(contactView(contact ?? emptyContact));
  });

  app.post('/families/:id/email', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);
    if (!sender) return c.json({ error: NOT_SET_UP }, 503);

    const parsed = FamilyEmailRequestSchema.safeParse(await c.req.json().catch(() => null));
    const email = parsed.success ? normalizeEmail(parsed.data.email) : null;
    if (!email) return c.json({ error: 'invalid email address' }, 400);

    const clientKey = c.req.header('CF-Connecting-IP');
    if (limitEmailCode && clientKey && !(await limitEmailCode(`email-code:${clientKey}`))) {
      return c.json({ error: 'too many codes requested, try again later' }, 429);
    }

    await store.pruneFamilyContacts(now());
    const code = generateVerificationCode();
    const started = startEmailVerification((await store.getFamilyContact(familyId)) ?? emptyContact, {
      codeHash: await hashVerificationCode({ familyId, email, code }),
      nowMs: now(),
    });
    if (!started.ok) return c.json({ error: 'a code was sent a moment ago, wait before asking again' }, 429);

    try {
      await sender.send({ to: email, ...codeMessage(code) });
    } catch {
      return c.json({ error: 'the email could not be sent' }, 502);
    }
    await store.putFamilyContact(familyId, started.contact);
    return c.body(null, 202);
  });

  app.post('/families/:id/email/verify', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);
    if (!sender) return c.json({ error: NOT_SET_UP }, 503);

    const parsed = VerifyFamilyEmailRequestSchema.safeParse(await c.req.json().catch(() => null));
    const email = parsed.success ? normalizeEmail(parsed.data.email) : null;
    if (!parsed.success || !email) return c.json({ error: BAD_CODE }, 400);

    await store.pruneFamilyContacts(now());
    const counted = await store.claimCodeAttempt({ familyId, maxAttempts: MAX_CODE_ATTEMPTS });
    if (!counted) return c.json({ error: BAD_CODE }, 400);

    const checked = verifyEmailCode(counted, {
      email,
      codeHash: await hashVerificationCode({ familyId, email, code: parsed.data.code.trim() }),
      nowMs: now(),
    });
    if (!checked.ok) return c.json({ error: BAD_CODE }, 400);

    await store.putFamilyContact(familyId, checked.contact);
    return c.json(contactView(checked.contact));
  });

  app.patch('/families/:id/email/consent', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    const parsed = FamilyEmailConsentRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid consent payload' }, 400);

    const updated = applyConsent(
      (await store.getFamilyContact(familyId)) ?? emptyContact,
      parsed.data,
      now(),
    );
    if (!updated) return c.json({ error: 'verify an email address first' }, 409);

    await store.putFamilyContact(familyId, updated);
    return c.json(contactView(updated));
  });

  app.delete('/families/:id/email', async (c) => {
    const familyId = c.req.param('id');
    const auth = await requireOwner(familyId, c.req.header('Authorization'));
    if ('error' in auth) return c.json({ error: auth.error }, auth.status);

    await store.deleteFamilyContact(familyId);
    return c.json(contactView(emptyContact));
  });
}
