# Running the parent -> child loop locally

How to see a real approval on the parent flow through the Sync Core to the
child app on an Android emulator, on one machine.

`10.0.2.2` is how the Android emulator reaches services on your host machine.
The QR must carry that host, so the child (emulator) can pull.

## 1. Start the Sync Core (reachable by the emulator)

```bash
SYNC_ENDPOINT=http://10.0.2.2:8787 PORT=8787 \
  bun run --filter @the-parent-app/sync-core dev
```

`SYNC_ENDPOINT` is embedded in the pairing payload the child receives, so it
points the child at your host. The server binds all interfaces, so the parent
browser still reaches it at `localhost:8787`.

## 2. Start the parent web app (pointed at that server)

```bash
VITE_SYNC_ENDPOINT=http://localhost:8787 \
  bun run --filter @the-parent-app/parent-web dev
```

Approve a few videos in Discover (each approval signs + pushes to the server),
then open **Pair** and click **Generate QR code**.

## 3. Start the child app on the emulator

```bash
cd apps/child-mobile
bun run emu
bunx expo start      # press a
```

On the Pair screen, either scan the QR or - easier on an emulator, whose camera
is virtual - click **Copy code** in the parent app and paste it into "Paste
pairing code". The child pulls the signed bundle, verifies it against the paired
key, and shows the approved videos.

## Reloading the parent

The parent persists its family, owner token, and signing key in `localStorage`,
so a reload keeps curating for the devices already paired to it - approve, pair,
and pull no longer have to happen in one sitting.

Two things follow from that:

- **The Sync Core must outlive the parent's reload.** If you restart the server
  (its default store is in-memory), the family the parent saved no longer
  exists, so the parent discards the identity and starts a fresh family. The
  child then needs re-pairing. Run the server with the sqlite store to avoid
  that.
- **Demo mode never persists.** With no `VITE_SYNC_ENDPOINT`, the parent embeds
  its own in-memory Sync Core, which is new on every load - so every load starts
  a new family by design.

To deliberately start over, clear the `tpa-curator-state` key in the browser's
local storage.

## Security note

That stored key can sign whitelists for the family, and `localStorage` is
readable by any script on the origin. The parent dashboard ships no third-party
scripts, which is what makes this acceptable today; moving the key into
IndexedDB as a non-extractable `CryptoKey` is the planned hardening (it is a
change to `apps/parent-web/src/lib/curatorStateStore.ts` alone). No client-side
storage is safe against someone with access to the unlocked parent device.
