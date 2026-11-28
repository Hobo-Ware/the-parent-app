import { describe, expect, test } from 'bun:test';
import { encodeParentLink, parseParentLink, type ParentLink } from './parentLink';

const link: ParentLink = {
  version: 1,
  familyId: '7c0e3f1a-8f7e-4c55-9d1e-2b2f0f3f5e11',
  ownerToken: 'owner-token_ABC-123',
  signingKey: 'MC4CAQAwBQYDK2VwBCIEIK0z',
  verifyKey: 'v3r1fy-k3y_',
};

describe('core: parentLink', () => {
  test('should round-trip through a URL-safe code', () => {
    const encoded = encodeParentLink(link);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseParentLink(encoded)).toEqual(link);
    expect(parseParentLink(`  ${encoded}\n`)).toEqual(link);
  });

  test('should refuse to encode an incomplete link', () => {
    expect(() => encodeParentLink({ ...link, ownerToken: '' })).toThrow();
  });

  test('should return null on garbage, other versions, and missing fields', () => {
    const encodeRaw = (value: unknown) =>
      btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

    for (const input of [
      '',
      'not base64 !',
      'AAAA',
      '%%%',
      encodeRaw('just a string'),
      encodeRaw({ ...link, version: 2 }),
      encodeRaw({ ...link, signingKey: undefined }),
      encodeRaw({ ...link, familyId: 42 }),
      encodeRaw([link]),
      btoa('\xff\xfe').replaceAll('=', ''),
    ]) {
      expect(parseParentLink(input)).toBeNull();
    }
  });
});
