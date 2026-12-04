import { describe, expect, it } from 'bun:test';
import { normalizeEmail } from './normalizeEmail';

describe('core: normalizeEmail', () => {
  it('should trim and lower-case a valid address', () => {
    expect(normalizeEmail('  User.Name+tag@Example.COM ')).toBe('user.name+tag@example.com');
  });

  it.each([
    '',
    'user',
    'user@',
    '@example.com',
    'user@example',
    'a@b@example.com',
    'a@example.com@example.com',
    'us er@example.com',
    '.user@example.com',
    'user.@example.com',
    'us..er@example.com',
    'user@-example.com',
    'user@example-.com',
    'user@example..com',
    'user@example.c0m1',
    'user@example.com\r\nBcc: other@example.com',
    'üser@example.com',
    `${'a'.repeat(65)}@example.com`,
    `user@${'a'.repeat(250)}.com`,
  ])('should reject %j', (raw) => {
    expect(normalizeEmail(raw)).toBeNull();
  });
});
