import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createSyncClient } from '@the-parent-app/api-client';
import { buildBundle, exportSigningKey, exportVerifyKey, generateSigningKeyPair, importSigningKey, signBundle } from '@the-parent-app/core/bundle';
import { encodePairingPayload } from '@the-parent-app/core/pairing';
import { fromEntries } from '@the-parent-app/core/whitelist';
import { type WhitelistEntry } from '@the-parent-app/core/entry';

interface DevFamily {
  baseUrl: string;
  familyId: string;
  ownerToken: string;
  signingKey: string;
  verifyKey: string;
  entries: WhitelistEntry[];
}

const statePath = process.env.DEV_FAMILY ?? `${process.env.HOME}/Documents/the-parent-app/dev-family.json`;
const [command = 'show', ...args] = process.argv.slice(2);

const load = (): DevFamily => JSON.parse(readFileSync(statePath, 'utf8')) as DevFamily;
const save = (family: DevFamily) => writeFileSync(statePath, `${JSON.stringify(family, null, 2)}\n`);
const clientFor = (family: Pick<DevFamily, 'baseUrl'>) =>
  createSyncClient({ baseUrl: family.baseUrl, signupSecret: process.env.SIGNUP_SECRET });

async function push(family: DevFamily) {
  const privateKey = await importSigningKey(family.signingKey);
  const signedBundle = await signBundle(
    buildBundle({ familyId: family.familyId, issuedAtMs: Date.now(), whitelist: fromEntries(family.entries) }),
    privateKey,
  );
  await clientFor(family).pushBundle({ familyId: family.familyId, ownerToken: family.ownerToken, signedBundle });
}

async function pairCode(family: DevFamily) {
  const grant = await clientFor(family).pairDevice({ familyId: family.familyId, ownerToken: family.ownerToken });
  return encodePairingPayload({ ...grant, publicKey: family.verifyKey });
}

switch (command) {
  case 'create': {
    const baseUrl = args[0] ?? 'http://localhost:8787';
    if (existsSync(statePath) && !args.includes('--force')) throw new Error(`${statePath} exists, pass --force`);
    const { familyId, ownerToken } = await clientFor({ baseUrl }).createFamily();
    const keys = await generateSigningKeyPair();
    const family: DevFamily = {
      baseUrl,
      familyId,
      ownerToken,
      signingKey: await exportSigningKey(keys.privateKey),
      verifyKey: await exportVerifyKey(keys.publicKey),
      entries: [],
    };
    save(family);
    await push(family);
    console.log(await pairCode(family));
    break;
  }
  case 'add': {
    const [target, refId, ...title] = args;
    if (target !== 'video' && target !== 'channel' && target !== 'playlist') throw new Error('target: video|channel|playlist');
    if (!refId) throw new Error('refId required');
    const family = load();
    const entry: WhitelistEntry = { kind: 'youtube', target, refId, title: title.join(' ') || refId, addedAtMs: Date.now(), addedBy: 'parent' };
    family.entries = [...family.entries.filter((e) => !(e.kind === 'youtube' && e.refId === refId)), entry];
    save(family);
    await push(family);
    console.log(`added ${target} ${refId}`);
    break;
  }
  case 'remove': {
    const family = load();
    family.entries = family.entries.filter((e) => !(e.kind === 'youtube' && e.refId === args[0]));
    save(family);
    await push(family);
    console.log(`removed ${args[0]}`);
    break;
  }
  case 'pair': {
    console.log(await pairCode(load()));
    break;
  }
  default: {
    const family = load();
    console.log(JSON.stringify({ familyId: family.familyId, entries: family.entries.map((e) => (e.kind === 'youtube' ? `${e.target}:${e.refId}` : e.kind)) }, null, 2));
  }
}
