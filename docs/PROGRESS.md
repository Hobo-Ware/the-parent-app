# Progress Ledger

Human-readable record of what's built, decided, and next. Keep it current: when
you finish a meaningful unit of work, add a dated line to the Changelog and tick
the relevant status. The authoritative plan is `docs/MASTER-PLAN.md`; this is the
"where are we" companion.

_Last updated: 2026-07-31. Code lives in the private repo `Hobo-Ware/the-parent-app`._
_Current goal: the child app installed on a real Android phone (target: end of August 2026)._

## Snapshot

- **Pipeline:** `bun run check` green (47 turbo tasks). **83 tests** across the
  headless packages/apps, incl. a full parent -> child loop integration suite.
- **Toolchain:** Bun (pm + runtime + `bun test`) + Turborepo. Web = Vite + Svelte
  5. Kid app = native Android (Kotlin). Backend = Hono.
- **Verified live:** parent-web in the browser.

## Phase status

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Monorepo scaffold + default-deny boundary lint | ✅ done |
| 1 | `core`: whitelist, Zod entries, signed bundles, pairing, Automerge CRDT | ✅ done |
| 2 | `sync-core`: Hono relay, pairing auth, in-mem + sqlite stores | ✅ done |
| 3 | Parent web dashboard (YouTube-style) | ✅ done |
| 3 | Parent session persistence (durable family + signing key) | ✅ done + tested |
| 3 | Child app: native Android kid app (`apps/child-android`) | ✅ pair, verify signed whitelists, offline downloads, kid screens |
| 4 | `web-guard`: default-deny DNR rule core | ✅ rule core done (extension shell pending) |
| 4 | Browser Guard extension shell (WXT) | ⬜ not started |
| 4 | Kid Launcher (Android) | ⬜ not started |
| 5 | Safe Contacts | ⬜ not started |
| 6 | Net Guard (DNS) | ⬜ not started |
| 7 | Curator Packs marketplace | ⬜ not started |
| - | Managed cloud deploy (Workers + D1) | 🟡 code + D1 ready, deploy blocked on a Cloudflare API outage |
| - | kidSAFE + COPPA compliance work | ⬜ not started (docs stubs exist) |

## Packages & apps

| Path | What | Tests |
| --- | --- | --- |
| `packages/core` | framework-agnostic domain core (whitelist, entries, bundles, pairing, curator state, CRDT) | 28 |
| `packages/sync-protocol` | Zod wire contract | - |
| `packages/api-client` | typed Sync Core client | 6 |
| `packages/web-guard` | Browser Guard DNR rule core | 5 |
| `packages/youtube-curator` | curator-only YouTube link lookup (channel page and oEmbed parsing) | 7 |
| `packages/config` | shared ESLint baseline | - |
| `apps/sync-core` | Hono backend (Workers + D1, and Node + sqlite) | 12 |
| `apps/parent-web` | curator dashboard, YouTube-style, themed, durable session | 11 |
| `apps/child-android` | native Kotlin kid app (Gradle build; no CI tasks) | on-device |
| `tests/` | headless parent -> child loop + restart durability (in-process Sync Core) | 11 |

## Key resolved decisions

See the decisions banner in `docs/MASTER-PLAN.md` for rationale. In short:
AGPL-3.0 (same-code cloud); framework = Lynx (Svelte-on-Lynx) for the Parent app
+ SvelteKit(→Vite SPA MVP) for web + **native Android (Kotlin) for the Child app** (Android TV is
an MVP need); Automerge CRDT; open-core + managed-cloud subscription; kidSAFE
COPPA Safe Harbor; Cloudflare free-tier-first; managed YouTube discovery (BYOK
optional); house style = plain hyphens only (no em/en dashes).

## Next steps

Ordered for one goal: the child app on a real Android phone by end of August.

1. **Deploy the Worker.** `bun run --filter @the-parent-app/sync-core deploy`,
   then set `SYNC_ENDPOINT` in `wrangler.jsonc` to the resulting public URL and
   `wrangler secret put SIGNUP_SECRET`. Blocked 2026-07-31 by a Cloudflare API
   outage (Workers endpoints returning 52x); the D1 database and schema are live.
2. **First APK.** Build the debug APK of `apps/child-android` with Gradle. Install on the phone
   and pair against the deployed endpoint with a hand-added real video id, which
   proves the whole path before any content work.
3. **Real YouTube discovery** - replace the `youtube-curator` fixtures (fake ids,
   nothing plays) with the Data API behind the same `Candidate` shape. Cache from
   the start: search costs 100 units of a 10,000/day quota.
4. **Curate-time expansion** for channels and playlists, so approving a container
   materialises videos in the whitelist. Until this lands the child feed is
   video-only by design.
5. Harden curator key storage: non-extractable IndexedDB `CryptoKey`. Swaps
   `apps/parent-web/src/lib/curatorStateStore.ts` only.
6. Android-TV pass for the child (the `Google_TV_1080p` AVD).
7. Browser Guard extension shell (WXT) - opens Phase 4 proper.
8. ✅ Parent session persistence (2026-07-26).
9. ✅ Pushed to the private repo `Hobo-Ware/the-parent-app` (2026-07-25).

## Changelog

- **2026-11-30** - connected phones: the Pair device page lists each paired
  phone (model name, paired day, last active day) with a Disconnect button.
  The server only lists a phone after it syncs, and never shows its token.
- **2026-11-30** - watch insights: the kids app counts play time per channel
  per day and uploads the totals; the parent's Allowed page shows a "Most
  watched" card with each channel's share over the last 30 days. Only
  per-channel totals leave the phone; older days are deleted on each upload.
- **2026-11-29** - parent web app is an installable PWA (manifest, app-shell
  service worker, Install app item, Add to Home Screen steps on iOS) and can send
  Web Push when a child asks to watch something: opt-in switch in settings, VAPID
  keys from env (off when unset), encrypted title-only payload, migration 0004.
- **2026-11-29** - parent dashboard restyled like YouTube: YouTube's greys,
  pill buttons, bundled Roboto, red logo and loading line, video cards with the
  actions pinned to the bottom, and list rows for History and Allowed. Every
  screen shows a skeleton at its final size while it loads, the QR code has a
  fixed box, and thumbnails fade in; layout shift reads 0 on every screen at
  390 and 1280 px, light and dark.
- **2026-11-29** - passkey sign-in for parents. After creating a family the
  parent can add a passkey; on another device "Sign in with passkey" brings the
  family back. The parent link is sealed with a key derived from the passkey
  (WebAuthn PRF) and stored per passkey (`passkeys` table, migration 0003); the
  server never sees the signing key or the PRF output. Built on SimpleWebAuthn.
  Browsers without PRF keep the parent link and recovery code.
- **2026-11-29** - open sign-up with bot protection. New families no longer
  need an invite code: the browser solves a short proof of work
  (`GET /families/challenge`, 19 bits, about a second in Chrome) and the worker
  caps new families per IP (`SIGNUP_LIMITER`, 3 a minute). The family id is the
  challenge id, so a solved challenge opens one family. `SIGNUP_SECRET` still
  works as an optional gate. The setup screen is now two choices: Start a new
  family, or Join your family.
- **2026-11-29** - access requests and a real parent dashboard. A paired
  device can ask to watch or subscribe (`POST /families/:id/requests`,
  idempotent per target and ref, 429 past 50 pending, 30-day lazy retention);
  the parent lists, approves (signs a normal whitelist entry), denies, and
  deletes them. Request status never grants playback. New owner-only
  `GET /families/:id/lookup` resolves a pasted YouTube link (oEmbed or channel
  page) using `core/youtubeRef` (Shorts and Mix playlists parse to null).
  parent-web gained a Requests view (default, 20s polling while visible), an
  "Add from YouTube link" box, a Create your family card gated by the invite
  code, and parent links / recovery codes (`core/parentLink`) to manage the
  family from a second browser. One worker, `the-parent-app`, now serves the
  dashboard and the API on https://the-parent-app.hoboware.workers.dev; the old
  `the-parent-app-sync` worker is still deployed and untouched.

- **2026-07-31** - started the road to a real device. Added the managed-cloud
  target (`worker.ts` + a D1 store sharing the self-host SQL shape; D1 chosen over
  KV because pair-then-pull would race eventual consistency) and created the
  `the-parent-app` D1 database with its schema applied. Gated family creation
  behind an optional `SIGNUP_SECRET`, since a public deploy would otherwise expose
  an unauthenticated write. Added the Android sideload config (package id, EAS
  preview profile -> apk).
  Two safety fixes found while surveying the device path: the child feed filtered
  on `kind` but not `target`, so an approved channel reached the player as a video
  id (a dead tile); and the child app's "Preview demo feed" button played real,
  unapproved YouTube ids under mismatched kid-friendly titles - now unreachable
  outside `__DEV__` per product-principles.md §1.
- **2026-07-26** - parent session persistence: the curator now restores its
  family, owner token, signing key, and whitelist across restarts, so devices
  paired earlier keep verifying (this retires the `docs/local-loop.md`
  limitation). Core gained `exportSigningKey`/`importSigningKey` and a versioned
  `curatorState` schema + storage port; the browser adapter is
  `parent-web/curatorStateStore.ts` (localStorage). A persisted identity the
  server no longer honors is discarded rather than retried - `GET /families/:id`
  (owner-only) plus `client.familyExists()` make that decision explicit, which is
  what keeps demo mode and a wiped backend recoverable. Covered by a
  restart-durability integration suite, including a negative control for the
  no-store behavior. Known trade-off, flagged per `safety-compliance.md`: the
  signing key is extractable in localStorage; non-extractable IndexedDB is the
  planned hardening.
- **2026-07-25** - pushed to the private repo `Hobo-Ware/the-parent-app`; added
  a headless parent -> child loop integration suite (new `tests/` workspace)
  that drives the real curator + child brains against an in-process Sync Core,
  asserting default-deny, curate, revoke, distrust (wrong key), and
  unpaired-rejection. Exposed `createCuratorSession` via a `parent-web/session`
  export so a neutral test can wire both brains without touching a consumer
  boundary.
- **2026-07-19** - child-mobile pairing: QR-scan + paste pair screen, persisted
  pairing, feed driven by `createChildSession().sync()` (verified pull) with a
  demo fallback. Enablers for the real loop: sync-core CORS, parent-web
  `VITE_SYNC_ENDPOINT` real-endpoint mode, "Copy code" on the QR panel, and
  `docs/local-loop.md`.
- **2026-07-13** - child-mobile restyled to a YouTube-mobile locked feed.
- **2026-06** - parent-web YouTube-style shell (sidebar/search/chips/cards),
  theming, Undo drain-border, suggestions wired into Discover; child-mobile Expo
  scaffold runs on device; `web-guard` + `suggestions` packages; child verified
  pull + key distribution; renamed project to The Parent App; seeded agent rules;
  Phases 0-2 built. (See `git log` for the commit-level record.)
