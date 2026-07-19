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

## Known limitation (until parent session persistence lands)

The parent app currently creates a fresh family + signing key on every page
load. Do the approve + pair + child-pull in **one** parent session; reloading
the parent invalidates the child's pairing. Persisting the parent's family and
key across reloads is the next step to make this durable.
