import { describe, expect, test } from 'bun:test';
import {
  CreateAccessRequestSchema,
  FamilyEmailConsentRequestSchema,
  PushConfigResponseSchema,
  PushSubscriptionRequestSchema,
} from './messages';

const valid = { target: 'video', refId: 'dQw4w9WgXcQ', title: 'A video' };

describe('sync-protocol: create access request', () => {
  test('should accept a minimal request', () => {
    expect(CreateAccessRequestSchema.parse(valid)).toEqual(valid);
  });

  test('should keep a thumbnail on an allowed https host', () => {
    for (const host of ['i.ytimg.com', 'yt3.ggpht.com', 'yt3.googleusercontent.com']) {
      const thumbnailUrl = `https://${host}/vi/x/hqdefault.jpg`;
      expect(CreateAccessRequestSchema.parse({ ...valid, thumbnailUrl }).thumbnailUrl).toBe(
        thumbnailUrl,
      );
    }
  });

  test('should drop a thumbnail from any other host or scheme instead of rejecting', () => {
    for (const thumbnailUrl of [
      'http://i.ytimg.com/vi/x/hqdefault.jpg',
      'https://evil.example/x.jpg',
      'https://i.ytimg.com.evil.example/x.jpg',
      'javascript:alert(1)',
      'not a url',
      42,
    ]) {
      const parsed = CreateAccessRequestSchema.parse({ ...valid, thumbnailUrl });
      expect(parsed.thumbnailUrl).toBeUndefined();
    }
  });

  test('should reject a malformed refId', () => {
    for (const refId of ['', 'has space', 'semi;colon', 'a'.repeat(65), '../etc']) {
      expect(CreateAccessRequestSchema.safeParse({ ...valid, refId }).success).toBe(false);
    }
    expect(CreateAccessRequestSchema.safeParse({ ...valid, refId: 'a'.repeat(64) }).success).toBe(
      true,
    );
  });

  test('should reject a missing or overlong title and an unknown target', () => {
    expect(CreateAccessRequestSchema.safeParse({ ...valid, title: '' }).success).toBe(false);
    expect(CreateAccessRequestSchema.safeParse({ ...valid, title: 'x'.repeat(301) }).success).toBe(
      false,
    );
    expect(CreateAccessRequestSchema.safeParse({ ...valid, target: 'short' }).success).toBe(false);
  });
});

const subscription = {
  endpoint: 'https://push.example.com/send/abc',
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
};

describe('sync-protocol: push subscription', () => {
  test('should accept a browser subscription and drop unknown fields', () => {
    const parsed = PushSubscriptionRequestSchema.parse({ ...subscription, expirationTime: null });
    expect(parsed).toEqual(subscription);
  });

  test('should reject a bad endpoint or wrong-sized keys', () => {
    for (const bad of [
      { ...subscription, endpoint: 'not a url' },
      { ...subscription, endpoint: `https://push.example.com/${'a'.repeat(2048)}` },
      { ...subscription, keys: { ...subscription.keys, p256dh: 'B'.repeat(86) } },
      { ...subscription, keys: { ...subscription.keys, auth: 'a'.repeat(21) } },
      { ...subscription, keys: { ...subscription.keys, auth: `${'a'.repeat(21)}=` } },
    ]) {
      expect(PushSubscriptionRequestSchema.safeParse(bad).success).toBe(false);
    }
  });

  test('should only carry a public key when push is available', () => {
    expect(PushConfigResponseSchema.safeParse({ available: false }).success).toBe(true);
    expect(PushConfigResponseSchema.safeParse({ available: true }).success).toBe(false);
    expect(PushConfigResponseSchema.safeParse({ available: true, publicKey: 'k' }).success).toBe(
      true,
    );
  });
});

describe('sync-protocol: family email consent request', () => {
  test('should accept one or both consents', () => {
    expect(FamilyEmailConsentRequestSchema.safeParse({ newsOptIn: true }).success).toBe(true);
    expect(
      FamilyEmailConsentRequestSchema.safeParse({ recoveryOptIn: false, newsOptIn: true }).success,
    ).toBe(true);
  });

  test('should reject an empty patch and non-boolean values', () => {
    expect(FamilyEmailConsentRequestSchema.safeParse({}).success).toBe(false);
    expect(FamilyEmailConsentRequestSchema.safeParse({ newsOptIn: 'yes' }).success).toBe(false);
  });
});
