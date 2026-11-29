import { describe, expect, test } from 'bun:test';
import { PARENT_LINK_VERSION, type ParentLink } from './parentLink';
import { openParentLink, sealParentLink } from './parentVault';

const link: ParentLink = {
  version: PARENT_LINK_VERSION,
  familyId: 'fam-1',
  ownerToken: 'owner-token',
  signingKey: 'signing-key',
  verifyKey: 'verify-key',
};

const secret = (fill: number) => new Uint8Array(32).fill(fill);

describe('core: parentVault', () => {
  test('should open a vault with the passkey secret that sealed it', async () => {
    const vault = await sealParentLink(link, secret(1));
    expect(await openParentLink(vault, secret(1))).toEqual(link);
  });

  test('should not reveal the parent link in the sealed text', async () => {
    const vault = await sealParentLink(link, secret(1));
    expect(vault).not.toContain('owner-token');
    expect(vault).not.toBe(await sealParentLink(link, secret(1)));
  });

  test('should refuse another passkey secret or a damaged vault', async () => {
    const vault = await sealParentLink(link, secret(1));
    expect(await openParentLink(vault, secret(2))).toBeNull();
    expect(await openParentLink(`${vault.slice(0, -2)}AA`, secret(1))).toBeNull();
    expect(await openParentLink('v1.!!', secret(1))).toBeNull();
    expect(await openParentLink('nope', secret(1))).toBeNull();
  });
});
