---
trigger: glob
globs: '**'
description: 'Core project overview: what this monorepo is, how it is structured, workspace + commit + tooling conventions. Apply to all files.'
applyTo: '**'
---

# Project Guidelines

## What this is

**The Parent App** (`the-parent-app`) is a free, open-source (AGPL-3.0),
**whitelist-first** suite of parental-control tools. The whole system is **default-deny**: nothing is
consumable by a child until a parent explicitly curates it in. See
`product-principles.md` for the non-negotiables that govern every change.

## Monorepo layout

TypeScript-first monorepo plus one native Android app. **Bun** is the package
manager, runtime and test runner; **Turborepo** runs tasks across the
workspace. Every app builds on a framework-agnostic domain core.

```
apps/
  parent-web/      # curator app: Svelte 5 + Vite SPA with a service worker
  child-android/   # consumer app: Kotlin + Jetpack Compose (Gradle, not in the bun workspace tasks)
  sync-core/       # backend: Hono on Cloudflare Workers + D1 (cloud), Bun + SQLite (local runs and tests)
packages/
  core/            # framework-agnostic TS domain core - zero UI/runtime deps
  sync-protocol/   # sync message shapes
  api-client/      # typed client for sync-core
  packs/           # starter packs and block lists (curator-only)
  web-guard/       # allowlist rules for websites
  youtube-curator/ # curator-only discovery
  config/          # shared lint and TS config
tests/integration/ # parent-child loop tests across packages
docs/              # MASTER-PLAN.md, PROGRESS.md, threat model, DPIA, self-hosting
```

Consumer apps must never import curator-only packages; lint enforces it.

`docs/MASTER-PLAN.md` describes the long-term plan, including apps that do not
exist yet. The tree above is what exists today; trust the code over the plan
when they differ, and point out the gap.

- **Apps are thin shells.** Routing, composition, and platform glue live in
  apps; domain logic lives in `packages/`. An app should read like wiring, not
  business rules.
- **Packages own one boundary each.** A package exposes a small public surface
  and hides its internals.
- **The domain core is sacred.** Whitelist schema, validation, sync protocol,
  and pairing live in `packages/core` with no dependency on any UI framework,
  HTTP server, or platform API. UI/runtime is swappable; the core is not.

## Commits

- **Conventional Commits only.** Types: `feat:`, `fix:`, `chore:`, `docs:`,
  `refactor:`, `test:`, `perf:`.
- Example: `feat: add channel approval flow`, `fix: reject unpaired sync client`.
- One logical change per commit. Keep the subject imperative and under ~50 chars.
- Scope by app or package where it helps: `feat(child-android): ...`,
  `fix(parent-web): ...`.

## Writing & prose style

- **Plain hyphens only.** Never use the em dash (U+2014) or the en dash
  (U+2013) in anything the project emits: code comments, commit messages, PR and
  issue text, UI copy, and docs. Use a hyphen `-`, or rephrase the sentence.
- Reason: house style - em dashes read as machine-generated, and the maintainer
  does not want the project's prose to look AI-written.

## Dependency boundaries (enforced, not advisory)

Curator-only capabilities (discovery, curator search, suggestions, anything
that ranks or recommends content) must be importable **only** by parent/curator apps.
Consumer apps physically cannot depend on them - the build fails if they try.
This is how `product-principles.md` is mechanically guaranteed. Never weaken a
boundary rule to make an import compile; move the code instead.

## Imports & paths

- Use workspace package names / path aliases, never deep relative chains
  (`../../../`).
- Import from the file that owns a symbol, not through a re-export barrel
  (see `implementation.md`).

## Commands

```sh
bun install
bun run check     # lint + typecheck + test + build across the workspace (what CI runs)
```

The Android app builds with Gradle from `apps/child-android`; see
`android.md`. CI runs its unit tests and debug builds in a separate job; run
them yourself too when you touch it or anything it mirrors.

## Repo hygiene

- **Stage explicit paths**, never `git add -A` or `git add .`. Check
  `git show --name-only HEAD` before pushing.
- Never commit secrets, keystores, local databases or `.env` files.
- One-off scripts (a probe, a migration run once) never reach main. Commit a
  script only when someone will run it again.
- Never commit a raw PNG; compress committed images.

## Tooling

- Format and lint with the repo's configured toolchain via the package scripts;
  do not introduce a second formatter.
- **Rule frontmatter quoting:** YAML frontmatter keys (`globs`, `applyTo`,
  `description`, `paths`, `trigger`) MUST use **single quotes** (`'`), never
  double quotes. This keeps the files parseable by Copilot, Gemini, and Claude.
  Never swap `'` for `"` in a rule header.
- **Always keep the `applyTo` key** in rule frontmatter for Copilot
  compatibility.
