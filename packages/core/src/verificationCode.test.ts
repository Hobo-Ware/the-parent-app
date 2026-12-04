import { describe, expect, it } from 'bun:test';
import { generateVerificationCode, hashVerificationCode } from './verificationCode';

describe('core: verificationCode', () => {
  it('should generate six digits, keeping leading zeros', () => {
    for (let i = 0; i < 200; i++) expect(generateVerificationCode()).toMatch(/^\d{6}$/);
  });

  it('should hash deterministically and bind the family, address and code', async () => {
    const base = { familyId: 'f', email: 'user@example.com', code: '123456' };
    const hash = await hashVerificationCode(base);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashVerificationCode(base)).toBe(hash);
    expect(await hashVerificationCode({ ...base, familyId: 'g' })).not.toBe(hash);
    expect(await hashVerificationCode({ ...base, email: 'other@example.com' })).not.toBe(hash);
    expect(await hashVerificationCode({ ...base, code: '123457' })).not.toBe(hash);
  });
});
