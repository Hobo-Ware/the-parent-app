import { writeFileSync } from 'node:fs';
import { buildBundle, exportVerifyKey, generateSigningKeyPair, signBundle } from '@the-parent-app/core/bundle';
import { encodePairingPayload } from '@the-parent-app/core/pairing';
import { fromEntries } from '@the-parent-app/core/whitelist';
import { type WhitelistEntry } from '@the-parent-app/core/entry';

const familyId = 'family-vectors';
const entries: WhitelistEntry[] = [
  { kind: 'youtube', target: 'video', refId: 'jNQXAC9IVRw', title: 'Me at the zoo', addedAtMs: 1700000000000, addedBy: 'parent' },
  { kind: 'youtube', target: 'channel', refId: 'UC4QobU6STFB0P71PMvOGN5A', title: 'Quote " backslash \\ tab \t newline \n', addedAtMs: 1700000000001, addedBy: 'parent' },
  { kind: 'youtube', target: 'playlist', refId: 'PLabc_DEF-123', title: 'Emoji 🦖 accents éà line sep   ctrl \u0001 \u001f del \u007f', addedAtMs: 1700000000002, addedBy: 'parent' },
  { kind: 'website', urlPattern: 'https://example.com/*', title: 'A site', addedAtMs: 1700000000003, addedBy: 'parent' },
  { kind: 'domain', domain: 'example.org', title: 'Lone \ud800 surrogate', addedAtMs: 1700000000004, addedBy: 'parent' },
];

const keys = await generateSigningKeyPair();
const otherKeys = await generateSigningKeyPair();
const publicKey = await exportVerifyKey(keys.publicKey);
const otherPublicKey = await exportVerifyKey(otherKeys.publicKey);
const signed = await signBundle(buildBundle({ familyId, issuedAtMs: 1700000001000, whitelist: fromEntries(entries) }), keys.privateKey);
const withUnknownKeys = { ...signed, bundle: { ...signed.bundle, extra: 'ignored', entries: signed.bundle.entries.map((e) => ({ ...e, note: 'ignored' })) } };
const tampered = { ...signed, bundle: { ...signed.bundle, entries: [...signed.bundle.entries, { kind: 'youtube', target: 'video', refId: 'dQw4w9WgXcQ', title: 'Sneaked in', addedAtMs: 1, addedBy: 'parent' }] } };
const empty = await signBundle(buildBundle({ familyId, issuedAtMs: 1700000002000, whitelist: fromEntries([]) }), keys.privateKey);

const vectors = {
  familyId,
  publicKey,
  otherPublicKey,
  pairingCode: encodePairingPayload({ familyId, deviceToken: 'device-token', syncEndpoint: 'https://sync.example.com', publicKey }),
  valid: JSON.stringify(signed),
  validWithUnknownKeys: JSON.stringify(withUnknownKeys),
  tampered: JSON.stringify(tampered),
  empty: JSON.stringify(empty),
};

const out = process.argv[2] ?? 'app/src/test/resources/bundle-vectors.json';
writeFileSync(out, `${JSON.stringify(vectors, null, 2)}\n`);
console.log(`wrote ${out}`);
