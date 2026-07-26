import { describe, expect, test } from 'bun:test';
import { type WhitelistEntry } from './entry';
import { fromEntries, isEntryAllowed, listEntries } from './whitelist';
import {
  buildBundle,
  exportSigningKey,
  exportVerifyKey,
  generateSigningKeyPair,
  importSigningKey,
  importVerifyKey,
  signBundle,
  verifyBundle,
  type SignedBundle,
} from './bundle';

const meta = { title: 'Approved', addedAtMs: 1, addedBy: 'parent' };
const channel: WhitelistEntry = { kind: 'youtube', target: 'channel', refId: 'abc', ...meta };
const app: WhitelistEntry = { kind: 'app', packageId: 'com.x', ...meta };

function bundle() {
  return buildBundle({ familyId: 'fam-1', issuedAtMs: 100, whitelist: fromEntries([channel, app]) });
}

describe('core: signed bundle', () => {
  test('a validly signed bundle verifies and round-trips the whitelist', async () => {
    const { privateKey, publicKey } = await generateSigningKeyPair();
    const signed = await signBundle(bundle(), privateKey);

    const whitelist = await verifyBundle(signed, publicKey);
    if (!whitelist) throw new Error('expected verification to succeed');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
    expect(listEntries(whitelist)).toHaveLength(2);
  });

  test('a tampered bundle fails verification (yields null, never throws)', async () => {
    const { privateKey, publicKey } = await generateSigningKeyPair();
    const signed = await signBundle(bundle(), privateKey);

    const tampered: SignedBundle = {
      ...signed,
      bundle: {
        ...signed.bundle,
        entries: [...signed.bundle.entries, { kind: 'domain', domain: 'evil.com', ...meta }],
      },
    };
    expect(await verifyBundle(tampered, publicKey)).toBeNull();
  });

  test('a bundle signed by another key is rejected', async () => {
    const issuer = await generateSigningKeyPair();
    const attacker = await generateSigningKeyPair();
    const signed = await signBundle(bundle(), issuer.privateKey);
    expect(await verifyBundle(signed, attacker.publicKey)).toBeNull();
  });

  test('a verify key survives JWK export -> import (the pairing channel)', async () => {
    const { privateKey, publicKey } = await generateSigningKeyPair();
    const signed = await signBundle(bundle(), privateKey);
    const reimported = await importVerifyKey(await exportVerifyKey(publicKey));
    const whitelist = await verifyBundle(signed, reimported);
    if (!whitelist) throw new Error('expected verification with the re-imported key');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
  });

  test('a signing key survives export -> import (a curator restart)', async () => {
    const { privateKey, publicKey } = await generateSigningKeyPair();
    const reimported = await importSigningKey(await exportSigningKey(privateKey));

    const whitelist = await verifyBundle(await signBundle(bundle(), reimported), publicKey);
    if (!whitelist) throw new Error('expected the re-imported signing key to still sign');
    expect(isEntryAllowed(whitelist, channel)).toBe(true);
  });

  test('entries are canonically ordered so signatures are reproducible', () => {
    const a = buildBundle({ familyId: 'f', issuedAtMs: 0, whitelist: fromEntries([channel, app]) });
    const b = buildBundle({ familyId: 'f', issuedAtMs: 0, whitelist: fromEntries([app, channel]) });
    expect(a.entries.map((e) => e.kind)).toEqual(b.entries.map((e) => e.kind));
  });
});
