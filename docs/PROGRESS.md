# Progress Ledger

Human-readable record of what's built, decided, and next. Keep it current: when
you finish a meaningful unit of work, add a dated line to the Changelog and tick
the relevant status. The authoritative plan is `docs/MASTER-PLAN.md`; this is the
"where are we" companion.

_Last updated: 2026-12-03. Code lives in the public repo `Hobo-Ware/the-parent-app` (public since 2026-12-03)._
_Current goal: the child app installed on a real Android phone - reached; next is real YouTube discovery for parents._

## Snapshot

- **Pipeline:** `bun run check` green (39 turbo tasks). **373 TypeScript tests**
  across the packages and apps, incl. a full parent -> child loop integration
  suite, plus **82 Android unit tests**. CI runs both on every push.
- **Toolchain:** Bun (pm + runtime + `bun test`) + Turborepo. Web = Vite + Svelte
  5 PWA. Kid app = native Android (Kotlin + Compose, JDK 21). Backend = Hono.
- **Live:** one Worker, `the-parent-app`, serves the dashboard and the API on
  https://the-parent-app.hoboware.workers.dev with D1. The kid app is sideloaded
  as an APK.

## Phase status

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Monorepo scaffold + default-deny boundary lint | ✅ done |
| 1 | `core`: whitelist, Zod entries, signed bundles, pairing, Automerge CRDT | ✅ done (CRDT not yet used by sync) |
| 2 | `sync-core`: Hono relay, pairing auth, in-mem + sqlite + D1 stores | ✅ done |
| 3 | Parent web dashboard (YouTube-style PWA, passkeys, requests, Web Push) | ✅ done |
| 3 | Child app: native Android (`apps/child-android`) | ✅ pair, signed whitelists, locked search with Ask to watch, offline downloads |
| 3.5 | Suggestions engine | ⬜ removed 2026-11-29 with Discover; rebuild with real discovery |
| 4 | `web-guard`: default-deny DNR rule core | ✅ rule core done (extension shell pending) |
| 4 | Browser Guard extension shell (WXT) | ⬜ not started |
| 4 | Kid Launcher (Android) | ⬜ not started |
| 5 | Safe Contacts | ⬜ not started |
| 6 | Net Guard (DNS) | ⬜ not started |
| 7 | Curator Packs marketplace | 🟡 built-in starter packs and block lists only |
| - | Managed cloud deploy (Workers + D1) | ✅ deployed |
| - | kidSAFE + COPPA compliance work | ⬜ not started (docs stubs exist) |

## Packages & apps

| Path | What | Tests |
| --- | --- | --- |
| `packages/core` | framework-agnostic domain core (whitelist, entries, bundles, pairing, curator state, CRDT) | 104 |
| `packages/sync-protocol` | Zod wire contract | 9 |
| `packages/api-client` | typed Sync Core client | 10 |
| `packages/web-guard` | Browser Guard DNR rule core | 5 |
| `packages/youtube-curator` | curator-only YouTube link lookup (channel page and oEmbed parsing) | 7 |
| `packages/packs` | curator-only starter packs and block lists | 5 |
| `packages/config` | shared ESLint baseline | - |
| `apps/sync-core` | Hono backend (Workers + D1, and Bun + sqlite) | 128 |
| `apps/parent-web` | curator dashboard PWA, YouTube-style, passkeys, requests, pairing | 94 |
| `apps/child-android` | native Kotlin kid app, flavors `kids` and `hugh` | 82 (Gradle, in CI) |
| `tests/` | headless parent -> child loop + restart durability (in-process Sync Core) | 11 |

## Key resolved decisions

See the decisions banner and the "What is actually built" note in
`docs/MASTER-PLAN.md`. In short: AGPL-3.0 (same-code cloud); parent = Vite +
Svelte 5 PWA (a Lynx phone app is still a plan); **child = native Android
(Kotlin)**; **the child keeps locked search** (owner, 2026-12-02); **the child
keeps NewPipe and is sideload only, never in a store** (owner, 2026-12-02);
signed bundle sync (Automerge in core, not wired in); open-core +
managed-cloud subscription; kidSAFE COPPA Safe Harbor; Cloudflare
free-tier-first; managed YouTube discovery (BYOK optional); house style = plain
hyphens only (no em/en dashes).

## Next steps

1. **Real YouTube discovery for parents** - the Data API behind
   `youtube-curator`, cached from the start (search costs 100 units of a
   10,000/day quota). Today parents add content from starter packs, a pasted
   link, or the child's requests.
2. Bring back parent-only suggestions on top of real discovery (Phase 3.5).
3. Harden curator key storage: non-extractable IndexedDB `CryptoKey`. Swaps
   `apps/parent-web/src/lib/curatorStateStore.ts` only.
4. Android TV pass for the child app (the `Google_TV_1080p` AVD).
5. Browser Guard extension shell (WXT) - opens Phase 4 proper.
6. ✅ Worker deployed and the child app on a real phone (2026-11).
7. ✅ Channels and playlists: the phone plays any video from an approved
   channel or playlist (`PlaybackGate.kt`), so curate-time expansion is no
   longer needed.

## Changelog

- **2026-12-05** - the hosted parent app signs in with hobopass. Families have
  an owner (`families.owner_user_id`, migration 0007), set when a signed-in
  parent creates one or when a browser holding the parent link claims it. The
  parent link is sealed with the PRF key of the hobopass passkey and stored per
  family and credential (`vaults`, migration 0008). The app's own passkey
  routes and client code are gone (the old `passkeys` table stays, unused). A
  signed account-deleted notice deletes every family the account owns.

- **2026-12-06** - parent web: "Other parent devices" has a Sign in button for
  an open family that is signed out, and a Sign out button when signed in. Sign
  out goes through the hobopass sign-out page and back to the app; the family
  stored in the browser stays.

- **2026-12-04** - the parent app moves to https://theparentapp.hoboware.dev/app/.
  The Worker serves the API, the app under `/app/`, and proxies the website from
  GitHub Pages. The workers.dev host keeps working (it sends old links to `/app/`),
  since paired kid phones sync there and passkeys stay bound to the host they
  were made on.
- **2026-12-03** - new logo: a coral shield with a white heart replaces the
  red play-button mark in both apps' top bars, the parent web icons and
  favicon, the kids app launcher icon, and the site's favicon, preview image
  and screenshots. The HughTube flavor keeps its own launcher icon.
- **2026-12-03** - parent web: the install button sits in the top bar instead
  of the settings menu, and **Pair device** gets a step-by-step guide for
  putting the kids app on the child's phone, with a download link and QR code
  for the latest kids APK on GitHub releases (v0.1.0 published; override with
  `VITE_KIDS_APK_URL`) and a copyable prompt parents can paste into any
  AI assistant for phone-specific help.
- **2026-12-03** - the repo is public, the kids app ships as a signed APK on
  GitHub releases (v0.1.0), and a presentation site with screenshots lives in
  `site/`, deployed by `.github/workflows/pages.yml` to
  https://theparentapp.hoboware.dev.
- **2026-12-02** - repo hygiene and docs: agent rules match the real apps
  (new `android.md`), CI tests and builds the Android app, local sqlite files
  untracked and purged from history, a refactor pass across sync-core,
  parent-web, api-client and child-android with no behavior change, and the
  master plan updated to what is built. Owner decisions: the child keeps
  locked search, keeps NewPipe, and is sideload only.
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
