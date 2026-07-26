# Progress Ledger

Human-readable record of what's built, decided, and next. Keep it current: when
you finish a meaningful unit of work, add a dated line to the Changelog and tick
the relevant status. The authoritative plan is `docs/MASTER-PLAN.md`; this is the
"where are we" companion.

_Last updated: 2026-07-26. Code lives in the private repo `Hobo-Ware/the-parent-app`._

## Snapshot

- **Pipeline:** `bun run check` green (47 turbo tasks). **77 tests** across the
  headless packages/apps, incl. a full parent -> child loop integration suite.
- **Toolchain:** Bun (pm + runtime + `bun test`) + Turborepo. Web = Vite + Svelte
  5. Mobile = Expo / React Native. Backend = Hono.
- **Verified live:** parent-web in the browser; child-mobile on an Android
  emulator (demo data).

## Phase status

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Monorepo scaffold + default-deny boundary lint | ✅ done |
| 1 | `core`: whitelist, Zod entries, signed bundles, pairing, Automerge CRDT | ✅ done |
| 2 | `sync-core`: Hono relay, pairing auth, in-mem + sqlite stores | ✅ done |
| 3 | Parent web dashboard (YouTube-style) | ✅ done (demo data) |
| 3 | Parent session persistence (durable family + signing key) | ✅ done + tested |
| 3 | Child app: verified-pull brain (`apps/child`) | ✅ done + tested |
| 3 | Child app: Expo UI (`apps/child-mobile`, YouTube-mobile) | ✅ runs on device (demo data) |
| 3.5 | `suggestions`: decomposed parent-only pipeline | ✅ done, wired into Discover |
| 4 | `web-guard`: default-deny DNR rule core | ✅ rule core done (extension shell pending) |
| 4 | Browser Guard extension shell (WXT) | ⬜ not started |
| 4 | Kid Launcher (Android) | ⬜ not started |
| 5 | Safe Contacts | ⬜ not started |
| 6 | Net Guard (DNS) | ⬜ not started |
| 7 | Curator Packs marketplace | ⬜ not started |
| - | Managed cloud / self-host deploy (Cloudflare) | ⬜ not started |
| - | kidSAFE + COPPA compliance work | ⬜ not started (docs stubs exist) |

## Packages & apps

| Path | What | Tests |
| --- | --- | --- |
| `packages/core` | framework-agnostic domain core (whitelist, entries, bundles, pairing, curator state, CRDT) | 28 |
| `packages/sync-protocol` | Zod wire contract | - |
| `packages/api-client` | typed Sync Core client | 6 |
| `packages/suggestions` | parent-only suggestion pipeline (sources -> filter -> rank) | 6 |
| `packages/web-guard` | Browser Guard DNR rule core | 5 |
| `packages/youtube-curator` | curator-only discovery (fixtures now, YouTube API later) | 2 |
| `packages/config` | shared ESLint baseline | - |
| `apps/sync-core` | Hono backend (Workers + Node targets) | 8 |
| `apps/parent-web` | curator dashboard, YouTube-style, themed, durable session | 11 |
| `apps/child` | child consumer brain (pair -> pull -> verify) | 3 |
| `apps/child-mobile` | Expo locked player (on-device; CI tasks are no-ops) | on-device |
| `tests/` | headless parent -> child loop + restart durability (in-process Sync Core) | 8 |

## Key resolved decisions

See the decisions banner in `docs/MASTER-PLAN.md` for rationale. In short:
AGPL-3.0 (same-code cloud); framework = Lynx (Svelte-on-Lynx) for the Parent app
+ SvelteKit(→Vite SPA MVP) for web + **RN/Expo for the Child app** (Android TV is
an MVP need); Automerge CRDT; open-core + managed-cloud subscription; kidSAFE
COPPA Safe Harbor; Cloudflare free-tier-first; managed YouTube discovery (BYOK
optional); house style = plain hyphens only (no em/en dashes).

Setup gotchas worth remembering: bun + Expo needs hierarchical Metro lookup +
package-exports + a few explicit Expo deps - documented in
`apps/child-mobile/README.md`.

## Next steps

1. On-device verify of the child pairing loop (`docs/local-loop.md`); polish.
   The loop *logic* now has headless coverage (`tests/`), so this is UI/device
   confidence, not contract correctness.
2. Android-TV pass for the child (the `Google_TV_1080p` AVD).
3. Harden curator key storage: move the signing key to a non-extractable
   IndexedDB `CryptoKey` so a script on the origin cannot lift it. Swaps
   `apps/parent-web/src/lib/curatorStateStore.ts` only.
4. Browser Guard extension shell (WXT) - opens Phase 4 proper.
5. ✅ Parent session persistence (2026-07-26).
6. ✅ Pushed to the private repo `Hobo-Ware/the-parent-app` (2026-07-25).

## Changelog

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
