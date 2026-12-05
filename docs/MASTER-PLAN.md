# Master Implementation Plan: The Parent App (`Hobo-Ware/the-parent-app`) (v2)

> A free and open-source **whitelist-first** parental-control suite.
> **Default-deny everywhere.** Nothing is consumable until a parent curates it in.
> Privacy-first: we build guardrails for kids, not surveillance of them.

**v2 adds:** competitive positioning, an expanded tool suite, a researched market + business model with a concrete path to $1M/yr, and a 2026-current child-safety & compliance framework. Research citations are inline and collected in §10.

> **Decisions resolved (2026-06-24, via adversarially-verified deep research - see §11):**
> - **License: AGPL-3.0**, with the hosted cloud running the *same* code as the repo (no feature-gated paywall). [DR]
> - **Framework: Lynx (Svelte-on-Lynx) for the Parent app + SvelteKit for web + Svelte (WXT) for the extension**, all on one **framework-agnostic TS domain core (Principle 6, non-negotiable)**. **Child app = React Native/Expo** - resolved 2026-06-25: Android TV is an MVP requirement and Lynx has no TV support yet (#164), so the Child player takes the documented RN/Expo fallback (mature video + Android TV). The TS core is shared regardless. See §2.3. [DR]
> - **Phase 3 build order (resolved 2026-06-25):** Parent **web dashboard** first (browser-reviewable), then native surfaces. UI built to `.agents/product-context.md` design judgment.
> - **Sync: Automerge CRDT** for the allowlist document, transport-agnostic across LAN/self-host/cloud; build the self-hosted Sync Core first. [DR]
> - **Monetization: open-core + managed-cloud subscription** (~$5-8/mo) as the primary line; donations supplement, never primary. Target ~7-13k paying families for $1M ARR. [DR]
> - **Compliance: pursue kidSAFE+ COPPA Safe Harbor early** (a real FTC-approved safe harbor, not just a seal) and architect to the amended COPPA Rule now. [DR]
> - **Infra: Cloudflare-first, free-tier-native** - the managed cloud runs on $0 infra (Workers + SQLite Durable Objects + D1 + Pages + R2) until subscriptions cover paid usage. Local-first design keeps requests minimal; ~10k active families fit the free tier (§2.4). [DR-cf]
> - **Target user = average parent+, zero-config by default.** YouTube discovery is **managed** (shared quota + caching + Packs-first) - no Google Cloud project or API key required. BYOK is an optional power-user/self-host escape hatch, never the default (§3.1).

> **What is actually built (2026-12-02).** Where the build and the plan below differ, the build wins and this list says how. `docs/PROGRESS.md` has the dated changelog.
> - **Child app = native Android (Kotlin + Jetpack Compose)** in `apps/child-android`, not Lynx or RN/Expo. Two flavors: `kids` and `hugh` (same app, own name and icon). The RN/Expo `child-mobile` app was removed on 2026-11-29. Phone first; the Android TV pass is still to do.
> - **Child playback and search use NewPipe's extractor on the phone**, not the YouTube IFrame player. Approved videos can be downloaded (up to 480p) for offline watching. **Owner decision, 2026-12-02: keep NewPipe; the child app is sideload only** (APK, no app store). See §8.1.
> - **Child search stays (owner, 2026-12-02).** Every unapproved result is locked; the child can only tap **Ask to watch** or **Ask to subscribe**, which lands in the parent's Requests view.
> - **Parent app = `apps/parent-web`**, a Vite + Svelte 5 SPA that installs as a PWA (Web Push for new requests). No native parent app exists yet; the Lynx parent app is still a plan.
> - **Parent discovery today:** starter packs (`packages/packs`), "Add from YouTube link" (oEmbed and channel page lookup in `youtube-curator`), and the child's requests. No YouTube Data API, no Google OAuth and no suggestions engine yet. The Phase 3.5 `suggestions` package and the Discover view were removed on 2026-11-29.
> - **Sync Core = one Hono app** (`apps/sync-core`): a Cloudflare Worker on D1 that also serves the parent dashboard, or Bun + SQLite for self-host. Plain SQL, no Drizzle. No Durable Objects, R2 or Pages yet.
> - **Sync moves whole signed bundles** (Ed25519, checked on the phone). Automerge lives in `packages/core` but is not wired into sync yet.
> - **Parent auth:** sign-in with hobopass (families owned by the hobopass user id, the parent link sealed with the PRF key of the hobopass passkey), parent links and recovery codes, and open sign-up behind a proof of work and a per-IP limit. Child: device pairing token from a QR code.
> - **Also built:** access requests, connected phones with Disconnect, and per-channel daily watch totals kept 30 days (see `product-principles.md` section 4).

---

## 0. Guiding Principles (non-negotiable)

1. **Default-deny.** No "blocklist" exists in the data model. Empty DB = child sees nothing. Block lists exist only to remove: the child app hides known-bad search results, and the parent can flag requests from blocked channels. A block list never grants access. No adversarial cat-and-mouse with new bad content - the opposite philosophy of every incumbent.
2. **Curator / Consumer split.** Parent app: authenticated, write-capable, the *only* place suggestions appear. Child app: read-only against the whitelist, no path (hidden or otherwise) to unapproved content.
3. **Suggestions never reach the consumer.** Discovery/ranking/"you might also approve" live only in the Parent app. Child app has no related rail, no algorithm, no autoplay into non-whitelisted content. It may have locked search: unapproved results never play and only offer a request to the parent (decided 2026-12-02).
4. **No surveillance of the child.** This is the ethical and competitive differentiator. Bark's model is to read a child's texts/email/images and alert parents [SW]. We reject that. The Child app collects no behavioral data shipped to third parties. Kids deserve guardrails, not a panopticon - and teens resent monitoring, which drives them to workarounds [APL-gaps].
5. **Local-first, self-hostable, no mandatory cloud.** Full stack must run on a home network with zero external accounts. Optional hosted sync is convenience, never a requirement. (This is also the foundation of the business model - see §9.)
6. **Write business logic once (framework-agnostic TS core).** All domain logic - the whitelist schema, validation, sync protocol, pairing, API clients - lives in plain TypeScript packages with **zero UI-framework dependency**, consumed by the Svelte web app and the Sync Core. The native Android child app does not import TypeScript; it checks the same signed bundles against test vectors generated from the TS core (`bun run vectors`), so both sides agree byte for byte. UI frameworks are swappable; the core is not. No domain rule may be duplicated in a UI layer. This is what makes the entire suite maintainable and what lets us pick the *best* (and lightest, and most-native) UI tech per platform without forking logic.

---

## 1. Executive Summary & Architecture

### 1.1 What we are building

A monorepo of independent-but-composable tools, all sharing one **whitelist** and the library that defines it.

| Tool | Platform | Role | Status |
| --- | --- | --- | --- |
| **YT Curator** (Parent) | Web (installable PWA); native iOS/Android later | Authenticated. Starter packs, add from a YouTube link, answer the child's requests, approve channels/playlists/videos. | Built (`apps/parent-web`) |
| **YT Player** (Child) | Android phone and tablet; Android TV and iOS later | Locked player. Home of approved content, locked search with Ask to watch, offline downloads. No comments/Shorts/live/algorithm. | Built (`apps/child-android`) |
| **Kid Launcher** | Android (launcher replacement) | Home screen showing only parent-approved installed apps. Default-deny app access. | Phase 4 |
| **Safe Contacts** | iOS, Android | Messaging/calls to parent-approved contacts only. Whitelist of people, not content. | Phase 5 |
| **Browser Guard** | Chrome/Firefox/Edge (MV3) | Default-deny web navigation on a desktop browser. | Phase 4 (rule core built in `packages/web-guard`) |
| **Net Guard** | DNS / local resolver | Network-level default-deny for unmanaged devices (TVs, consoles). | Phase 6 |
| **Curator Packs** | Marketplace in Parent app | Community/expert-curated shareable whitelists ("Toddler STEM", "Homeschool K-2"). | Phase 7 (built-in starter packs ship today) |
| **Sync Core** | Self-hostable backend (optional) | Stores and relays signed whitelist bundles, pairing, requests. | Built (`apps/sync-core`, deployed on Workers) |

### 1.2 The market wedge (why this wins)

The 2026 parental-control market is **$1.2-1.8B, growing 11-18%/yr** toward $4-5B by 2034 [FBI][SMR][GGI]. 72% of parents are concerned about online safety; ~68% of households already use monitoring tools [FBI]. The space is crowded but **monoculturally default-allow**:

| Incumbent | Philosophy | Weakness we exploit |
| --- | --- | --- |
| **Bark** | Surveillance + AI alerting (scans texts/email/images for 29+ themes) [SW] | Privacy-invasive; reactive (flags after exposure); closed SaaS; subscription. |
| **Qustodio** | Category web filtering + app/time rules [SW] | Default-allow then block categories; iOS gaps; closed; subscription. |
| **Canopy** | On-device AI explicit-image blocker [SW] | Single-purpose; closed; relies on classifier accuracy, not curation. |
| **Apple Screen Time / Google Family Link** | OS-native time + "allowed websites only" [APL] | Per-ecosystem, not cross-platform; coarse; no curated content discovery for parents. |
| **WhitelistVideo** | YouTube allow-only (closest philosophical match) [WLV] | YouTube-only; closed/SaaS; no broader suite; no self-host. |
| **Pi-hole / eBlocker / AdGuard Home** | Network DNS allow/block [OSS] | Network-only; technical setup; not content curation; not kid-facing UX. |

**Nobody offers: whitelist-first + cross-platform suite + open-source + self-hostable + zero child-surveillance + free core.** That is the wedge. We are not "a better Bark"; we are the *opposite philosophy*, for the (large, growing) segment of parents who want curation over surveillance and ownership over subscription.

### 1.3 Data flow

```
                         ┌──────────────────────────┐
                         │      PARENT APP           │
   YouTube link lookup ─►│   (Curator, authed)       │
   (oEmbed, channel page)│  starter packs + links +   │
                         │  child's access requests   │
                         │  approve → mutate whitelist│
                         └────────────┬──────────────┘
                                      │ writes (signed)
                                      ▼
                    ┌─────────────────────────────────────┐
                    │   WHITELIST (single source of truth) │
                    │   packages/core (Zod, signed bundles)│
                    │   storage: LAN | self-host | cloud   │
                    └──┬─────────┬──────────┬─────────┬────┘
            read-only  │         │          │         │
                       ▼         ▼          ▼         ▼
                  ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────┐
                  │YT Player│ │Launcher│ │Browser │ │Net Guard │
                  │ (Child) │ │ (apps) │ │ Guard  │ │ (DNS)    │
                  └────────┘ └────────┘ └────────┘ └──────────┘
```

Today only the YT Player box exists on the consumer side. Its one way back to the parent is an access request ("Ask to watch" / "Ask to subscribe"), which never grants playback by itself.

The whitelist is the spine. Parent writes; every other surface reads. The schema is **content-type-agnostic** - a `WhitelistEntry` can be a YouTube channel, a website, an installed app, a contact, or a DNS domain. That polymorphism is what lets one core power the whole suite.

### 1.4 Three sync topologies (a family picks one; all are default-deny)

1. **LAN-embedded (zero-config).** Parent app runs an embedded sync server (mDNS discovery + signed bundle push). No internet, no account. Best privacy.
2. **Self-hosted Sync Core.** A `docker run` on a NAS/VPS. Enables remote approvals. Recommended middle ground - and the cleanest contract to build first.
3. **Managed cloud (Hobo-Ware-operated).** Optional paid convenience for non-technical families. Same API as self-host. **This is the primary revenue line (§9).**

**Build order:** Self-hosted Sync Core first (forces a clean client/server contract); LAN-embedded = "Sync Core embedded in the Parent app"; managed cloud = the same server we operate.

**Today:** self-host (Bun + SQLite) and the managed cloud (one Worker + D1) both run. LAN-embedded is not built.

---

## 2. Tech Stack Justification

### 2.1 Decisions

| Layer | Choice | Why |
| --- | --- | --- |
| Monorepo | **Turborepo + Bun workspaces** | Bun is the package manager, runtime, and test runner (one fast tool, no separate Node/Vitest); Turborepo adds the cross-package task graph + caching. Nx is overkill when ~90% is TS. |
| Child app (built) | **Native Android: Kotlin + Jetpack Compose**, JDK 21, Gradle | Chosen over Lynx and RN/Expo once Android TV and offline video became MVP needs. Plays and searches through NewPipe's extractor; checks the parent's Ed25519 signature itself. Flavors `kids` and `hugh`. |
| Mobile (Parent, Launcher/Contacts; not started) | **Lynx (ByteDance)**, authored in **Svelte-on-Lynx** | True native rendering (PrimJS dual-thread engine, TikTok-production-proven), web-like authoring, **supports Svelte** → unifies the UI language with the web. Consumes the same TS core. **Staged adoption (see §2.3):** pilot on the Parent app (no video/TV needs); Child player gated on resolving 2 Lynx blockers - no mature native video component yet, and **no Android TV/tvOS** (open issue #164). |
| Mobile fallback (Child player) - superseded | **React Native (Expo)** | Tried and removed on 2026-11-29 in favor of native Android. Documented fallback if Lynx's video + Android-TV story isn't ready by Phase 3. Mature `react-native-youtube-iframe`, Android TV, OTA via EAS. The TS core is identical either way, so this is a UI-layer swap, not a rewrite. |
| Parent web | **Svelte 5** (MVP: Vite SPA → SvelteKit later). Built as a Vite SPA and installable PWA, served by the Sync Core Worker. | Lightweight: smaller bundles, less boilerplate. The TS domain core is framework-agnostic so nothing is lost. **MVP ships as a Vite + Svelte 5 SPA** (lowest config, browser-reviewable in one command); graduates to SvelteKit when SSR, routing, or a colocated marketing site is needed. Same Svelte authoring model as Lynx mobile. |
| Browser extension | **WXT + Svelte + TS** | MV3 **bundle size is load-bearing** (smaller content script = faster, less memory); Svelte's near-zero runtime is a genuine win here. WXT supports Svelte first-class; one codebase → Chrome/FF/Edge; reuses `whitelist-core`. |
| Shared logic | **TypeScript packages** | One language across mobile/web/extension/backend. A schema change is one PR the type-checker propagates everywhere. **This is the real reuse axis** - framework-agnostic, so RN (mobile) + Svelte (web/ext) consume it identically. |
| Backend | **Hono** (Cloudflare Workers + Bun targets) | Same backend code runs on Workers (managed cloud) and Bun + SQLite (self-host). Cloudflare-first, **free-tier-native** (§2.4). |
| Sync rooms (not built) | **Durable Objects (SQLite-backed)**, one per family | On the **free plan** (5GB total, not billed for storage); colocates the family CRDT doc + compute. WebSocket hibernation = idle connections cost nothing. |
| DB | **D1 (cloud) + SQLite (self-host/LAN)**, plain SQL with numbered migrations (no Drizzle) | Both SQLite-dialect → one schema, one query layer, two targets. D1 free tier (5GB, 100k row-writes/day) is ample - whitelist writes are rare. Per-family state lives in the DO, not D1. |
| Static + assets | **Cloudflare Pages (SvelteKit) + R2 (bundles)**. Today the Worker's static assets serve the dashboard and D1 holds the bundles. | Pages hosts the web app/docs free; R2 stores signed whitelist bundles with **zero egress fees**. KV avoided as a write store (1k writes/day cap). |
| Whitelist data model | **Automerge (CRDT)**. In `packages/core`, not yet used by sync, which moves whole signed bundles. | Multiple parents curate offline and merge cleanly; whitelist is append-mostly → ideal for CRDTs; transport-agnostic across LAN/self-host/cloud. Scoped to the allowlist doc only. |
| Auth | Parent: **hobopass sign-in** (built, with the parent link sealed by the hobopass passkey PRF), parent links + recovery codes; Google OAuth only once the YT Data API lands. Child: **device pairing token** (never a kid-managed password). | Minimal, passwordless, revocable. |
| Validation | **Zod** | Single runtime+compile-time source of truth, shared everywhere. |
| CI/Release | **GitHub Actions + Changesets**; a CI job tests and builds the Android app with Gradle | Standard OSS combo; mobile build tool follows the chosen mobile framework. |

### 2.2 The core bet: a framework-agnostic TS core, lightest UI per platform

Per Principle 6, the load-bearing asset is the **TypeScript domain core** (whitelist schema, validation, sync protocol, pairing, API clients) - imported identically by mobile and web, with **zero UI-framework dependency**. A schema change is one PR the type-checker propagates everywhere. UI frameworks sit *on top* of this core and are swappable; the core is not. Flutter is rejected precisely because it would force a Dart re-implementation of that core forever.

With the core insulated, the UI layer is the lightest, most-native tool per platform - and ideally **one authoring model (Svelte) across all of them**:
- **Mobile: Lynx, authored in Svelte-on-Lynx** - true native rendering, and Lynx natively supports Svelte, so the same mental model spans mobile + web.
- **Web: SvelteKit**; **Extension: Svelte via WXT** - small bundles, low runtime overhead, self-host/Pi-friendly.

"Shared components" across the mobile/DOM boundary was always a myth (native views ≠ DOM); the genuine win is **one TS core + one UI language (Svelte)**, not shared component code.

### 2.3 Lynx adoption is staged (de-risking the flagship)

> **Outcome:** the Child gate below resolved to neither Lynx nor RN/Expo. The child app is native Android (see the status note at the top). The Parent app shipped as the web PWA first; a Lynx parent app is still open.

Lynx is TikTok-production-proven but its third-party ecosystem is ~1 year old. Two concrete gaps block putting the **Child video player** on it today:
1. **No mature native video component.** The Child app's whole job is locked YouTube-IFrame playback; RN has `react-native-youtube-iframe`, Lynx does not - we'd build and own a native module.
2. **No Android TV / tvOS.** A stated Child target; tracked upstream in lynx-family/lynx issue #164 (open since Mar 2025) [DR-lynx].

**Plan:**
- **Phase 3 (Parent app) ships on Lynx** - browse/list/approve UI has no video or TV dependency, so it proves Lynx + Svelte-on-Lynx + the TS core on the lowest-risk surface.
- **Child player decision gate at Phase 3:** if (1) a production-grade Lynx YouTube module exists (ours or community) and (2) Android-TV support has landed → Child ships on Lynx. **Else Child ships on RN/Expo** (identical TS core; UI-layer swap only) and migrates to Lynx when the gaps close. We may contribute the video module / TV support upstream as an OSS deliverable.

**Tradeoffs named:** Lynx's small ecosystem + evolving APIs + smaller contributor pool vs its native fidelity and Svelte unification. The staged gate caps the downside - the flagship kids player never depends on unproven video/TV.

### 2.4 Cloudflare infrastructure & free-tier frugality (mandate: $0 until revenue)

**Constraint:** the managed cloud must run entirely within Cloudflare's free tier until subscriptions cover paid usage. Verified free-tier limits (2026) [DR-cf]: Workers **100k req/day** (10ms CPU/invocation), Durable Objects (SQLite) **100k req/day + 5GB**, D1 **5GB / 100k row-writes/day**, R2 **10GB, no egress fees**, KV 100k reads but only **1k writes/day**, Pages 500 builds/mo.

**The binding constraint is requests/day, not storage** (a whitelist is KB-sized; 5GB DO storage = hundreds of thousands of families). So the design is engineered to minimize cloud requests:

1. **Local-first does the work; cloud is a thin sync relay.** All CRDT merging happens on the parent device; the cloud only stores + relays signed deltas. Sync touches the cloud a handful of times/day. (YouTube discovery is the one server-routed flow - see §3.1 - but it is occasional, cached, and Packs-first, so it stays well inside budget.)
2. **One Durable Object per family** holds the CRDT whitelist in its SQLite - free, isolated, compute colocated with data. No per-request DB round-trips.
3. **WebSocket hibernation, never polling.** (Not built yet: the child app pulls the bundle, and parent-web polls requests every 20 s only while the page is visible.) Push sync via hibernatable DO WebSockets - idle connections don't burn the request budget. Polling would blow the 100k/day cap; it's banned by design.
4. **Static on Pages + R2, zero egress.** SvelteKit dashboard, docs, and downloadable signed whitelist bundles serve from Pages/R2 at no cost.
5. **Self-host is the pressure valve.** Power users self-host (zero cost to us) and reduce load on our free-tier cloud - the AGPL + local-first design actively offloads us.
6. **Cost-ceiling monitor.** Alert at ~70% of any free-tier limit. Crossing a limit means we have enough active families to justify enabling the paid plan - **growth itself funds the upgrade.**

**Headroom math:** at ~10 cloud requests/family/day, 100k req/day ≈ **~10,000 active families on $0 infra.** Converting ~13k paying families is the $1M target (§7) - so we comfortably reach revenue-funding *before* outgrowing the free tier. The free tier is a genuine bridge to revenue, not a toy.

**Same code, both targets:** Hono + Drizzle run on Workers+DO+D1 (cloud) and Node+SQLite (self-host) unchanged - frugality on our side, portability for self-hosters.

---

## 3. Expanded Tool Suite (the "more opportunities" research)

Research into parent complaints and incumbent gaps surfaced these whitelist-shaped opportunities. Each reuses `whitelist-core`; each is default-deny.

1. **YT Curator + YT Player** (MVP) - the flagship. Whitelist = channels/playlists/videos.
2. **Kid Launcher (Android)** - replaces the home screen; shows only parent-approved *installed apps*. Today parents juggle per-OS app limits; a single default-deny launcher is cleaner. Whitelist = app package IDs.
3. **Safe Contacts** - calls/messages only to parent-approved people. Apple shipped exactly this ("approve who kids communicate with," child requests, parent one-tap approves) in 2025 [APL-news], validating demand; we make it cross-platform + open. Whitelist = contacts.
4. **Browser Guard (desktop)** - default-deny navigation; only approved origins/paths load. Fills the desktop gap incumbents handle poorly. Whitelist = origins/URL patterns + YouTube video IDs.
5. **Net Guard (network)** - DNS allowlist for devices that can't run our apps (smart TVs, consoles). Same space as Pi-hole/eBlocker/AdGuard Home [OSS] but driven by the family whitelist and a kid-friendly setup. Whitelist = domains.
6. **Curator Packs (marketplace)** - shareable, expert/community-curated whitelists ("Toddler STEM", "Homeschool Grade 2", "Faith-based"). This is simultaneously (a) the Principle-3-compliant *suggestion* surface, (b) a network-effect/community-contribution engine, and (c) a monetization lever (§9). Packs are reviewed/signed before adoption.
7. **Safe Search proxy** (later) - a whitelisted search experience that returns results only from approved domains, instead of filtering an open index.
8. **Cross-tool Time Budgets** (later) - per-approved-item time limits layered on top of the whitelist (e.g., 30 min/day of an approved channel). Whitelist-first, with time as a secondary constraint - not the primary control.

The suite strategy: **win YouTube first** (clearest pain, clearest wedge vs WhitelistVideo [WLV]), then expand surface area so a family standardizes on one curated, private ecosystem instead of stitching together Bark + Screen Time + Pi-hole.

### 3.1 YouTube access model - managed by default, BYOK optional (target user: average parent+)

**Target user is the average parent, not a developer.** So the default experience requires **no Google Cloud project, no API keys, no technical setup** - open the app, search/browse, tap Approve.

Key facts that make this frugal *and* simple:
- **Child playback and search use zero Data API quota** - the child app streams and searches through NewPipe's extractor on the phone. Quota is only ever spent on *parent curation/discovery*, which is occasional.
- **YouTube Data API quota is per-project, not per-user** - so OAuth sign-in alone would not isolate quota; the real levers are caching + cheap endpoints + Packs.

**Three access tiers:**

| Tier | Who | How YouTube discovery works |
| --- | --- | --- |
| **Managed (default)** | Average parents | Discovery routes through our backend on a **shared, quota-increased Google project**, with **aggressive metadata caching** (D1/R2). Kids content overlaps heavily across families (Ms Rachel, Numberblocks…) → high cache-hit rate → few real API calls. **Curator Packs are the primary discovery path** (zero API cost). No Google account or key required. |
| **Connected (optional)** | Parents who want their own subs/playlists | One-tap "Sign in with Google" (OAuth) to import their subscriptions. Still uses managed quota + cache. Zero setup beyond the tap. |
| **BYOK (optional, advanced)** | Power users + self-hosters | Plug in your own API key for unlimited personal quota. The natural default for self-hosters (own backend + own key). **Never required.** |

**Today:** no Data API calls are made. Parents add content from starter packs, a pasted YouTube link, or the child's requests.

**Keeping shared quota viable:** apply for a YouTube quota increase early; cache all metadata; prefer cheap endpoints (channels/playlists/videos = 1 unit) over `search.list` (100 units); make Packs the main discovery surface; per-account search rate-limit. The shared API key lives server-side only (never in the client), so it can't be extracted/abused. *Note: YouTube quota is a rate cap, not a dollar cost - this does not affect the $0-infra promise (§2.4).*

---

## 4. Monorepo Directory Structure

What exists today:

```
the-parent-app/
├── README.md  LICENSE  CONTRIBUTING.md  SECURITY.md
├── turbo.json  package.json (Bun workspaces)  tsconfig.base.json  eslint.config.mjs
├── .changeset/   .github/workflows/
│
├── apps/
│   ├── parent-web/         # Vite + Svelte 5 PWA - Curator dashboard (starter packs, links, requests, pairing)
│   ├── sync-core/          # Hono backend (Workers + D1, Bun + SQLite); also serves parent-web
│   └── child-android/      # Kotlin + Compose kid app (flavors kids, hugh)
│
├── packages/
│   ├── core/               # framework-agnostic TS domain core (Principle 6): whitelist, entries, signed bundles, pairing, CRDT
│   ├── sync-protocol/      # Zod wire contract
│   ├── api-client/         # typed Sync Core client
│   ├── youtube-curator/    # YouTube link lookup - PARENT ONLY (boundary-enforced)
│   ├── packs/              # starter packs + block lists - PARENT ONLY
│   ├── web-guard/          # Browser Guard default-deny rule core
│   └── config/             # shared ESLint baseline
│
├── tests/                  # headless parent -> child loop against an in-process Sync Core
└── docs/                   # MASTER-PLAN, PROGRESS, dpia, threat-model, self-hosting, local-loop
```

Planned, not started: `parent-mobile`, `kid-launcher`, `safe-contacts` and `browser-guard` apps; `services/net-guard`; a parent-only `suggestions` package (a first version was built in Phase 3.5 and removed on 2026-11-29).

**Boundary enforced by the dependency graph:** `youtube-curator` and `packs` (and any future `suggestions`) are dependencies of parent apps **only**. A consumer app that imports them fails lint - a default-deny `no-restricted-imports` rule in `eslint.config.mjs`. The Kotlin child app has no TypeScript dependencies at all. Locked child search is allowed (§0, Principle 3), but it ranks nothing of its own and only leads to a request. *Principle 3 is mechanically enforced, not just documented.*

---

## 5. Child-Safety & Compliance Framework (2026-current)

This is a kids product handling minors' data; compliance is a launch gate, not an afterthought. Our minimal-data, no-surveillance design is the primary mitigation - it means we collect almost nothing to regulate.

### 5.1 COPPA (US) - the timeline that matters

- Amended Rule: **published Fed. Register Apr 22, 2025; effective Jun 23, 2025; full-compliance deadline Apr 22, 2026** [DR][PLM]. **Safe-harbor programs (i.e. kidSAFE participants) face an *earlier* deadline** - so the certification path must start well before April 2026 [DR].
- New obligations: **separate verifiable consent before any third-party sharing** (one consent no longer covers both collection and sharing), the notice must **name recipients or their categories**, and **16 CFR 312.10 prohibits indefinite retention** - retain only as long as necessary, then delete, with a **written data-retention policy** [DR]. New scope also covers biometric + government IDs [PLM].
- Penalties up to **$53,088 per violation** [FTC].
- **Our posture:** collect no biometrics, no child PII beyond a pairing token; **zero third-party SDKs/ad/analytics** in the Child app; never sell/share data (there is none); publish a written retention policy. COPPA compliance becomes largely structural - and directly side-steps the failure pattern in **72% of studied parental-control apps that shared data with undisclosed third parties** [DR/PETS20].

### 5.2 State laws + Age-Appropriate Design (monitor, don't hardcode)

- **California Age-Appropriate Design Code (CAADCA)**: DPIAs + default high-privacy settings - **but partially enjoined**; the 9th Circuit narrowed the injunction in *NetChoice v. Bonta* (Mar 2026) [DR]. Enforceability is in flux, so **treat CAADCA as a legal-review item, not a frozen spec.** Maryland Kids Code and others add obligations.
- **Our posture:** ship a DPIA in `docs/`; defaults maximally private; no behavioral profiling - which satisfies the *spirit* of these codes regardless of how litigation lands.

### 5.3 Certification = legal safe harbor (not just a badge)

- **kidSAFE+ COPPA is an FTC-approved COPPA Safe Harbor** (16 CFR 312.11): certified operators are **"deemed to be in compliance"** and FTC enforcement routes through the program [DR]. This is a legal shield, not just a marketing seal.
- Requirements: neutral age screening, parental notice + verifiable consent, parental access to the child's data, security + retention policies, posted COPPA privacy policy, annual audits + ongoing oversight [DR].
- **Caveat:** safe harbor is *conditional, revocable* "deemed compliance," contingent on actual ongoing compliance - not absolute immunity [DR]. Treat it as a strong shield to maintain, not a one-time checkbox.

### 5.4 App-store kids rules

- Both stores impose strict kids-category rules: no third-party ads/analytics, parental gates, COPPA/GDPR-K. Our design already satisfies these.
- **Apple parental-control scrutiny:** Apple has historically removed third-party apps that use MDM/device-management hacks to compete with Screen Time. **Mitigation:** stay in the "curated content player / kids app" lane, not device management; the Child app is "a video app that only plays parent-approved videos."

### 5.5 Honest limits (state them publicly)

No client-side control is unbypassable by a determined technical teen (sideloading, DoH, IP literals, factory reset). We layer (app + extension + Net Guard) for defense-in-depth and **document the limits honestly** rather than overpromising - which also lowers liability and builds trust.

---

## 6. Step-by-Step Implementation Roadmap

Each phase ends with a verifiable goal.

### Phase 0 - Repo Setup & Guardrails (week 1)
**Goal:** clean-clone `bun install && bun run check` (lint + typecheck + test + build) green; CI enforces it.
1. Bun workspaces + Turborepo + `tsconfig.base.json` + shared `config` package.
2. **Dependency-boundary lint** forbidding consumer apps from importing curator/YouTube/packs (codifies Principle 3 on day one).
3. GitHub Actions (install→lint→typecheck→test→build) + branch protection.
4. Changesets, LICENSE, CONTRIBUTING, SECURITY, threat-model + DPIA stubs.
**Verify:** clean-clone CI passes; an intentional `child → youtube-curator` import fails lint.

### Phase 1 - Whitelist Core & Sync Protocol (weeks 2-3)
**Goal:** typed, validated, CRDT-backed polymorphic whitelist + defined client/server contract; invariants unit-tested.
1. `whitelist-core`: polymorphic `WhitelistEntry` (youtube | website | app | contact | domain), Zod schemas, inferred types.
2. Encode invariants as property tests: empty whitelist → zero consumable items; only explicit entries visible; channel/playlist expansion happens at curate/sync time, never via live algorithmic fetch on the child.
3. `crdt.ts` (**Automerge** - transport-agnostic, LWW-convergent; the allowlist doc *only*, not all app state), `sync-protocol` (signed/versioned bundles), `pairing` (QR + device token).
**Verify:** property tests prove no input yields a consumable item absent from the whitelist; two offline replicas merge deterministically.

### Phase 2 - Sync Core Backend (weeks 3-4, overlaps P1)
**Goal:** self-hostable backend on the sync protocol; one codebase runs on Node (Docker) and Cloudflare Workers.
1. `apps/sync-core` (Hono + Drizzle + SQLite/D1); family account model.
2. Sync routes; Durable Object (cloud) / in-process room (Node) per family.
3. Parent passkey/email-link auth + child pairing-token issuance.
4. Dockerfile + `docs/self-hosting.md`; deploy managed instance to Cloudflare.
**Verify:** curate→pull round-trips on both targets; unpaired client rejected.

### Phase 3 - Parent & Child MVP (weeks 5-9) - the headline demo
**Goal:** parent approves a channel on their phone; within seconds the child grid shows only that channel and plays it, with no path to anything else.

> **As built:** the parent side is the web PWA, the child side is the native Android app, and that loop is built: approve in the dashboard, the phone pulls the signed bundle and plays only what it allows. Discovery is starter packs, links and child requests, not the Data API. The two bullets below are the original plan.

- **Parent: ships on Lynx (Svelte-on-Lynx)** - proves the Lynx + Svelte + TS-core stack on a video/TV-free surface. Google OAuth → YouTube Data API (`youtube-curator`); browse/search; **Approve** → `WhitelistEntry`; pair child (QR).
- **Child player framework gate (decide at start of Phase 3):** ship on Lynx **iff** a production-grade Lynx YouTube/video module exists **and** Android-TV support has landed; **else ship Child on RN/Expo** (same TS core, UI-layer only). Either way: read-only consume; grid of approved content; `player` with related/comments/Shorts/up-next suppressed; offline bundle cache.
**Verify:** fresh child device = empty grid; approve one channel → grid shows only it; no reachable UI (deep links/back-button) to unapproved content; player runs natively on the chosen framework (incl. Android TV if targeted).

### Phase 3.5 - Suggestions engine (Parent-only) (weeks 9-10)

> Built on 2026-06-25, then removed with the Discover view on 2026-11-29. To be rebuilt when real discovery lands.
Decomposed pipeline in `packages/suggestions/` (parent-only, boundary-enforced): single-responsibility **sources** behind one `(context) -> Candidate[]` interface → **safety-filter** (dedup vs approved; enforce never-surface-to-child) → **ranker** → **orchestrator** that fans the sources out and merges.
- **MVP ships two sources only:** `related-channels` (YT relations of approved channels) + `pack-matches` (relevant Curator Packs). The interface makes `creator-expansion` and `co-approval` drop-in later, as need arises - not built up front (YAGNI).
**Verify:** suggestions render in Parent; adding a third source touches no existing source; static analysis confirms `packages/suggestions` is absent from every Child/consumer bundle.

### Phase 4 - Browser Guard + Kid Launcher (weeks 10-14)
- Browser Guard: WXT MV3 (rule core in `packages/web-guard` is built; the extension shell is not); `declarativeNetRequest` default-deny (catch-all block + allow exceptions); YouTube content script hides search/Shorts/related; parent-account-locked settings.
- Kid Launcher (Android): launcher replacement listing only approved app package IDs.
**Verify:** one approved domain loads, all others blocked; launcher hides all non-approved apps; kid can't disable without the parent account.

### Phase 5 - Safe Contacts (weeks 14-17)
Messaging/calls limited to parent-approved contacts; child requests → parent one-tap approve (mirrors validated Apple flow [APL-news]). **Verify:** messages only to whitelisted contacts; a new-contact request requires parent approval.

### Phase 6 - Net Guard (weeks 17+)
DNS allowlist recipe (Pi-hole/Unbound/AdGuard Home) in **allow-only mode** fed by the family whitelist; optional appliance image. Document bypass limits honestly. **Verify:** unmanaged device resolves only whitelisted domains.

### Phase 7 - Curator Packs Marketplace (parallel from ~week 12)
Shareable signed whitelist packs; in-Parent-app discovery; expert/community submission + review. **Verify:** importing a pack adds only its signed entries; packs never surface in any Child surface.

### Phase 8 - Hardening, Compliance, Launch (ongoing)
E2E (Playwright for parent-web, device tests for the Android app); accessibility pass on Child app; complete `docs/`; one-command self-host; **security review + kidSAFE certification + DPIA** before public launch.

---

## 7. Market & Business Model - the path to $1M/yr

### 7.1 The blueprint: Home Assistant / Nabu Casa

The load-bearing precedent (verified) is **Plausible Analytics**: an **AGPL open-core + optional managed-cloud subscription** with a self-host option that reached **$1M ARR with 7,000+ paying subscribers** (June 2022), growing to ~$3.1M / 15,000+ subscribers by 2024 [DR]. This is *exactly* the model and license we chose. **Home Assistant Cloud (Nabu Casa)** is a second precedent for the recurring ~$6.50/mo subscription on top of a free self-hostable core [DR] - though its exact full revenue mix is not reliably documented, so we lean on Plausible for the hard $1M datapoint. Pi-hole shows pure donations sustain a project but stay small [PH]. **Verified lesson: donations alone do not reach $1M** - Plausible got six $5 donations in six months while its cloud product grew to $8,500+ MRR; Caleb Porzio's "$1M on GitHub Sponsors" was cumulative over ~5 years and ~72% came from a *paid product*, only ~$5k from pure donations [DR]. **Sell convenience; let donations supplement.**

### 7.2 Our revenue lines (open-core + hosted + community)

| Line | What it is | Free vs paid boundary |
| --- | --- | --- |
| **Managed Cloud Sync** (primary) | Hobo-Ware-hosted Sync Core: remote approvals, multi-parent sync, encrypted off-site whitelist backup, push notifications. | Core, LAN sync, and self-host are **free forever**. Cloud convenience is paid (~$5-8/family/mo or ~$50/yr). |
| **Curator Packs** | Marketplace of expert/community packs. Free community packs; paid premium packs (curated by educators/orgs) with revenue share. | Engine of both value and contribution. |
| **Hardware (later)** | Pre-flashed "Net Guard" Pi appliance or a locked kid tablet image. | Optional, à la HA Green. |
| **Donations** | GitHub Sponsors + Open Collective (transparent, ~10% fee) [GHS][OC]. | Always on; funds the foundation, not gated features. |
| **Org/education licensing** (later) | Schools/libraries deploying the suite; support + SLA. | Open-core enterprise add-ons. |

### 7.3 The $1M math (conservative, cloud-led)

- $1M ARR ÷ ~$78/yr ($6.50/mo) ≈ **~12,800 paying families.**
- The 2026 market is $1.2-1.8B with ~68% of households using tools [FBI]; 12.8k families is a **rounding error** of total demand - the question is reach/conversion, not market size.
- Blended target (illustrative): 10k cloud subscribers (~$650k) + paid packs revenue-share (~$150k) + donations/sponsors (~$100k, cf. Babel's top sponsor alone gave $150k+ over years [OC]) + hardware/licensing (~$100k) = **~$1M/yr within a few years** if adoption compounds. Plausible hit the same number with 7,000 subs on a *near-identical* model [DR].
- **Near-zero COGS:** infra runs on Cloudflare's free tier up to ~10k active families (§2.4), and self-hosters cost us nothing. So early revenue is almost pure margin - funds development before infra spend kicks in, and the free→paid Cloudflare upgrade is triggered exactly when subscriber growth pays for it.
- **Why it's reachable:** free + open + private is the cheapest *and* most trustworthy option in a market where everyone else charges $50-100/yr for surveillance. We win on price, ethics, and ownership; we monetize the families who want zero-setup convenience.
- **Unverified for our niche:** every $1M precedent (Plausible/analytics, Home Assistant/home-automation, Porzio/dev-tooling) is an *adjacent* domain. Willingness-to-pay for a *kids-safety* managed cloud is unproven - validate with a paid beta before banking on the conversion rate. [DR]

### 7.4 Go-to-market

1. **Win a beachhead:** "the open-source, private YouTube for kids" - direct wedge vs WhitelistVideo [WLV], with a broader suite roadmap.
2. **Community flywheel:** Curator Packs make the product better as it grows and turn parents/educators into contributors (the contribution half of the goal).
3. **Trust as marketing:** kidSAFE seal + "we never read your kid's messages" + auditable open source. In a market defined by surveillance fatigue, *not spying* is the pitch.
4. **Distribution:** r/privacy, r/selfhosted, Home Assistant-adjacent communities, homeschool networks, privacy/FOSS press.

---

## 8. Risk Assessment

### 8.1 YouTube API & ToS (highest risk)

| Risk | Mitigation |
| --- | --- |
| Data API quota (10k units/day; search = 100/call; quota is per-*project*) | **Managed shared quota + heavy caching + Packs-first discovery** (§3.1), since child playback costs 0 quota and kids content overlaps across families. Apply for a quota increase early; prefer 1-unit endpoints over search; per-account rate-limit. **BYOK optional** for power users/self-hosters. Quota is a rate cap, not a dollar cost - no infra-cost risk. |
| ToS on playback (official player only; no ad-strip/stream-rip) | **Decided 2026-12-02: keep NewPipe, sideload only.** The child app plays, searches and downloads through NewPipe's extractor, which YouTube's terms do not allow, so it is never listed on the Play Store or any other store; families install the APK themselves. Accepted risk: YouTube changes can break playback until NewPipe updates. The original plan (official IFrame Player, no extraction) only comes back if a store listing is ever wanted. |
| OAuth verification for sensitive scopes | Budget for Google's verification; minimal read-only scopes; privacy policy ready. |
| API deprecation | Isolate all YT coupling in `youtube-curator`; whitelist is platform-agnostic so a future Vimeo/podcast curator is additive. |

### 8.2 App-store restrictions
- Apple parental-control removals → stay in "kids content player" lane, not device management; use Kids Category compliance (no third-party ads/SDKs, parental gate). OTA only for whitelist fixes, never feature-smuggling.
- The Android child app is sideload only (owner, 2026-12-02), so store kids-category rules do not apply to it. They still apply to any future iOS or store-listed app.

### 8.3 Data privacy & security
- Minimal data (whitelist + pairing material only); **signed sync bundles** so a child device can't be fed an altered/expanded whitelist via MITM; short-lived, revocable, read-only, device-bound pairing tokens; secure self-host defaults (HTTPS required, LAN-bound unless opened). COPPA/CAADCA: see §5.

### 8.4 Business / sustainability
| Risk | Mitigation |
| --- | --- |
| Donations alone won't hit $1M | Hybrid model (§7): cloud sub is the primary line; donations supplement [NC][PH]. |
| Open core resentment ("paywalling") | Core + LAN + self-host **free forever**; only convenience/hosting is paid. Transparent Open Collective accounting [OC]. |
| Scope creep (8 tools) | Ship YT MVP first (P0-3); everything else is explicitly later. |
| Maintenance burden | Typed boundaries + small packages + strong CI lower contributor friction; Packs marketplace recruits non-code contributors. |

### 8.5 Decisions resolved (verified via deep research, 2026-06-24 - see §11)
- **License: AGPL-3.0**, hosted cloud runs the *same* code (no feature-gated paywall). Plausible's MIT→AGPL switch (to stop corps exploiting permissive terms) + finlynq's same-code cloud are the precedents [DR]. Trade-off: deters some corporate adopters - acceptable for a consumer/family product.
- **Framework: Lynx/Svelte-on-Lynx (native mobile, staged) + SvelteKit (web) + Svelte/WXT (extension)** on a framework-agnostic TS core (Principle 6). *Superseded for the Child app:* native Android (Kotlin + Compose), see the status note at the top. One Svelte authoring model end-to-end. *Caveat:* Lynx is TikTok-proven but young - no native video component and no Android TV yet (#164), so the Child player is gated behind those and falls back to RN/Expo if unmet by Phase 3 (§2.3). No verified head-to-head vs RN/Flutter on our exact workload exists - decision rests on native-fidelity + Svelte-unification, capped by the staged gate.
- **Sync: Automerge CRDT** for the allowlist doc, transport-agnostic across LAN/self-host/cloud; **self-hosted Sync Core built first**. *Caveat:* CRDT gives LWW convergence, not semantic merge, and at least one team (Cinapse) moved off CRDTs - so scope CRDTs to the allowlist, not all state [DR].
- **Monetization: open-core + managed-cloud subscription** primary; donations supplement. Validate kids-niche willingness-to-pay with a paid beta [DR].
- **Compliance: pursue kidSAFE+ COPPA Safe Harbor early; architect to amended COPPA now; treat CAADCA as monitor-not-hardcode** [DR] (see §5).

**Remaining open (need owner input, not research):** final cloud price point; whether to incorporate a foundation (à la Open Home Foundation) for donation governance; Answered: Android ships the Child app first; it keeps NewPipe and is sideload only (§8.1).

---

## 9. Immediate Next Actions
Phases 0-2 and the Phase 3 loop are built. The ordered next steps live in `docs/PROGRESS.md`. Still open from the original list:
1. **Open Collective + GitHub Sponsors** set up at launch of the public repo (start the donation flywheel early) [GHS][OC].

---

## 10. Sources

- [FBI] Fortune Business Insights - Parental Control Software Market. https://www.fortunebusinessinsights.com/parental-control-software-market-104282
- [GGI] Global Growth Insights - 12.25% CAGR forecast. https://www.globalgrowthinsights.com/market-reports/parental-control-software-market-124665
- [SMR] Strategic Market Research - $3.04B by 2030. https://www.strategicmarketresearch.com/market-report/parental-control-software-market
- [SW] SafeWise - Best Parental Control Apps of 2026. https://www.safewise.com/resources/parental-control-filters-buyers-guide/
- [WLV] WhitelistVideo - allow-only YouTube approach. https://whitelist.video/blog/best-youtube-parental-control-apps
- [OSS] Open-source parental controls roundup (Pi-hole, eBlocker, AdGuard Home, KeexyBox). https://medevel.com/parental-control-1738/ ; https://eblocker.org/en/
- [APL] Apple - parental controls (allowed websites only, contact approval). https://support.apple.com/en-us/105121
- [APL-news] Apple Newsroom (2025) - expanded communication approval. https://www.apple.com/newsroom/2025/06/apple-expands-tools-to-help-parents-protect-kids-and-teens-online/
- [APL-gaps] Parental control gaps / teen pushback. https://allaboutcookies.org/best-parental-control-apps
- [PLM] PrivacyLawMap - COPPA 2026 (April 22 deadline, biometrics, third-party consent). https://privacylawmap.com/blog/coppa-compliance-guide-2026
- [UC] Usercentrics - COPPA 2026 key requirements. https://usercentrics.com/us/knowledge-hub/coppa-compliance/
- [FF] Freshfields - updated COPPA + Maryland Kids Code. https://www.freshfields.com/en/our-thinking/blogs/a-fresh-take/a-new-era-for-child-online-privacy-updated-coppa-rule-and-maryland-kids-code-imp-102mop1
- [FTC] FTC COPPA Rule (16 CFR Part 312). https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa
- [kidSAFE] kidSAFE+ COPPA Certified Seal. https://kidsafe.com/our-seals/coppa-seal
- [NC] Nabu Casa / Home Assistant revenue model (cloud sub + hardware + foundation). https://www.nabucasa.com/about/ ; https://tech.yahoo.com/home/articles/deal-nabu-casa-company-behind-170015813.html
- [PH] Pi-hole donations / GitHub Sponsors / Patreon / affiliates. https://pi-hole.net/donate/
- [GHS] GitHub Sponsors via Open Source Collective. https://docs.oscollective.org/campaigns-and-partnerships/github-sponsors
- [OC] Open Collective transparency + Babel sponsor example. https://opencollective.com/github-sponsors
- [OSS-monetize] Open-core / AGPL / dual-licensing monetization. https://dev.to/whoffagents/how-to-monetize-an-open-source-project-freemium-open-core-and-license-gating-4il6 ; https://en.wikipedia.org/wiki/Open-core_model

### [DR] Deep-research findings (adversarially verified, 2026-06-24)

Primary sources surfaced by the verification workflow (24/25 claims confirmed 3-0 or 2-1; the "Nabu Casa exact revenue mix" claim was killed 0-3):
- License: Plausible MIT→AGPL rationale https://plausible.io/blog/open-source-saas ; https://plausible.io/blog/open-source-licenses · finlynq AGPL + same-code cloud https://github.com/finlynq/finlynq · MIT counter-example (CST) https://github.com/childscreentime/cst
- Framework: Expo platform modules https://docs.expo.dev/router/advanced/platform-specific-modules/ · RN platform code https://reactnative.dev/docs/platform-specific-code · Expo local-first https://docs.expo.dev/guides/local-first/
- Sync: Automerge https://automerge.org/ ; conflicts model https://automerge.org/docs/reference/documents/conflicts/ · CRDT counter-signal (Cinapse) https://powersync.com/blog/why-cinapse-moved-away-from-crdts-for-sync
- Monetization: Plausible $1M ARR https://plausible.io/blog/open-source-saas · Porzio $1M playbook https://calebporzio.com/i-just-cracked-1-million-on-github-sponsors-heres-my-playbook · Home Assistant Cloud https://www.nabucasa.com/
- [DR-cf] Cloudflare free-tier limits (2026): Workers 100k req/day; SQLite Durable Objects on free plan (5GB, not billed for storage); D1 5GB/100k writes-day; R2 10GB no egress; KV 1k writes/day; Pages 500 builds/mo. https://developers.cloudflare.com/durable-objects/platform/pricing/ ; https://developers.cloudflare.com/workers/platform/pricing/ ; https://developers.cloudflare.com/d1/platform/limits/ ; https://developers.cloudflare.com/changelog/2025-12-12-durable-objects-sqlite-storage-billing/
- [DR-lynx] Lynx (ByteDance) state mid-2026: native rendering, Svelte/React/Vue authoring, Android/iOS/Web first-class, no Android TV/tvOS (issue #164), young ecosystem / no mature video module. https://lynxjs.org/ ; https://github.com/lynx-family/lynx/issues/164 ; https://www.groovyweb.co/blog/react-native-vs-flutter-vs-expo-vs-lynx-2026 ; https://appwrite.io/blog/post/bytedance-lynx-vs-react-native
- Compliance: COPPA amendment (Fed. Register) https://www.federalregister.gov/documents/2025/04/22/2025-05904 · retention rule https://www.law.cornell.edu/cfr/text/16/312.10 · checklist https://privacylawmap.com/blog/coppa-rule-amendments-april-2026-compliance-checklist · kidSAFE Safe Harbor https://kidsafe.com/our-seals/coppa-seal ; FTC approval https://www.ftc.gov/news-events/news/press-releases/2014/02/ftc-approves-kidsafe-safe-harbor-program · CAADCA / NetChoice v. Bonta https://www.cooley.com/news/insight/2026/2026-03-30-netchoice-v-bonta-ninth-circuit-narrows-injunction-against-californias-ageappropriate-design-code-act · PETS 2020 parental-control privacy study https://software.imdea.org/~alessandra.gorla/papers/Feal-ParentalControlApps-PETS20.pdf

---

## 11. Verified open questions (research could not close)

The deep-research pass flagged these as unresolved by evidence - decide with an owner, not more searching:
1. **Lynx maturity for the Child player** - closed: the Child app went native Android instead. Still relevant if a Lynx parent app is built.
2. **AGPL same-code-cloud vs feature-gated open-core** - finlynq (same code, no paid tiers) and Plausible (paid cloud) point different ways on core/cloud divergence.
3. **CAADCA's concrete obligations + enforceability** are in active litigation (NetChoice v. Bonta) - legal review required.
4. **Kids-niche willingness-to-pay** for a managed-cloud subscription is unproven; all $1M precedents are adjacent domains. Validate with a paid beta.

---

*v2 supersedes v1. Per-phase detailed specs live in `docs/` once the repo is scaffolded.*
