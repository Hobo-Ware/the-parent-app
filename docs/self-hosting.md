# Self-hosting the Sync Core

The hosted Parent App signs parents in with hobopass, the shared Hoboware
sign-in server, and every family is owned by a hobopass account. Self-hosting is
not a supported path: the code is open source, and these notes describe the Bun
and SQLite entry point for people who adapt it themselves. That entry point
creates families without an owner and has no sign-in, so the account features
(family ownership, the passkey vault, account deletion) are off.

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
- `CHALLENGE_KEY` - secret for signing sign-up challenges. Set it to
  a long random value; without it a new one is made on every start, which only
  invalidates challenges that were in flight.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` - optional. All three
  turn on push notifications to the parent web app when a child asks to watch
  something. Make a key pair with `bun run --filter @the-parent-app/sync-core vapid:generate`
  and use a `mailto:` or `https:` contact as the subject. Unset, the server
  reports push as unavailable and the parent app hides the switch. The
  notification carries only the requested title, encrypted for the parent's
  browser; Google, Apple or Mozilla (the browser's push service) relays it.

The parent web app's **Pair device** page links to the latest kids app from
this repo's GitHub releases, with a download button and a QR code the child's
phone can scan. Set the build setting `VITE_KIDS_APK_URL` to link your own
`.apk` instead, or set it empty to hide the link; the page then tells parents to
ask whoever runs the server for the file.

## API shape

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/families` | none | Create a family; returns `{ familyId, ownerToken }`. |
| `POST` | `/families/:id/devices` | owner | Pair a child device; returns the pairing payload. |
| `DELETE` | `/families/:id/devices/:token` | owner | Revoke a device. |
| `PUT` | `/families/:id/bundle` | owner | Push the latest signed whitelist bundle. |
| `GET` | `/families/:id/bundle` | device | Pull the latest signed bundle. |
| `GET` | `/families/:id/push` | owner | Whether push is set up, and the public key to subscribe with. |
| `POST` | `/families/:id/push/subscriptions` | owner | Save this browser's push subscription. |
| `DELETE` | `/families/:id/push/subscriptions` | owner | Remove a subscription by endpoint. |

The server is a thin relay: it stores and serves **signed** bundles but does not
itself decide policy. Clients verify signatures (default-deny on failure). Keep
your `ownerToken` secret - it authorizes curation and device pairing.

## Targets

The same `createApp()` runs on any `FamilyStore`. Bun + SQLite is the self-host
default for local runs and tests; the hosted app swaps in a Cloudflare-backed store
(D1) without touching the handlers. See
`.agents/rules/backend.md` and `docs/MASTER-PLAN.md` §2.4.
