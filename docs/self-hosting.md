# Self-hosting the Sync Core

The Sync Core is optional. The Parent App works on a single device and over a
local network with no account. Self-host only if you want remote approvals or
multi-device sync that you fully own.

> Status: Phase 2. The HTTP API and a Bun + SQLite implementation exist and are
> tested. A container image and the managed-cloud (Cloudflare) adapter come
> later.

## Run it (Bun)

```bash
bun install
PORT=8787 DB_PATH=the-parent-app.sqlite bun run --filter @the-parent-app/sync-core dev
```

Environment:

- `PORT` - listen port (default `8787`).
- `DB_PATH` - SQLite file path (default `the-parent-app.sqlite`).
- `SYNC_ENDPOINT` - the public URL devices reach this server at; embedded in the
  pairing payload (default `http://localhost:$PORT`).
- `PARENT_ORIGIN` - the origin the parent web app is served from. Passkeys are
  bound to its host name (default: the origin of `SYNC_ENDPOINT`).
- `CHALLENGE_KEY` - secret for signing sign-up and passkey challenges. Set it to
  a long random value; without it a new one is made on every start, which only
  invalidates challenges that were in flight.

## API shape

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/families` | none | Create a family; returns `{ familyId, ownerToken }`. |
| `POST` | `/families/:id/devices` | owner | Pair a child device; returns the pairing payload. |
| `DELETE` | `/families/:id/devices/:token` | owner | Revoke a device. |
| `PUT` | `/families/:id/bundle` | owner | Push the latest signed whitelist bundle. |
| `GET` | `/families/:id/bundle` | device | Pull the latest signed bundle. |

The server is a thin relay: it stores and serves **signed** bundles but does not
itself decide policy. Clients verify signatures (default-deny on failure). Keep
your `ownerToken` secret - it authorizes curation and device pairing.

## Targets

The same `createApp()` runs on any `FamilyStore`. Bun + SQLite is the self-host
default; the managed cloud swaps in a Cloudflare-backed store (D1 + a per-family
Durable Object) without touching the handlers. See
`.agents/rules/backend.md` and `docs/MASTER-PLAN.md` §2.4.
