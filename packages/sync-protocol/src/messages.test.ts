import { describe, expect, test } from 'bun:test';
import { CreateAccessRequestSchema } from './messages';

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
