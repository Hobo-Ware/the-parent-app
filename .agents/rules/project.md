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

TypeScript-first monorepo. **Bun** is the package manager, runtime, and test
runner; **Turborepo** orchestrates tasks across the workspace. The load-bearing
asset is a framework-agnostic domain core that every app imports.

```
apps/
  parent-mobile/   # Curator app (native)
  parent-web/      # Curator dashboard (web)
  child/           # Consumer app - locked-down player
  ...              # additional consumer/enforcer surfaces
  sync-core/       # backend: Cloudflare Workers (cloud) + Node (self-host)
packages/
  core/            # ⭐ framework-agnostic TS domain core - zero UI/runtime deps
  ...              # shared libs (typed clients, UI kits, design tokens)
```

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

## Writing & prose style

- **Plain hyphens only.** Never use the em dash (U+2014) or the en dash
  (U+2013) in anything the project emits: code comments, commit messages, PR and
  issue text, UI copy, and docs. Use a hyphen `-`, or rephrase the sentence.
- Reason: house style - em dashes read as machine-generated, and the maintainer
  does not want the project's prose to look AI-written.

## Dependency boundaries (enforced, not advisory)

Curator-only capabilities (discovery, search, suggestions, anything that ranks
or recommends content) must be importable **only** by parent/curator apps.
Consumer apps physically cannot depend on them - the build fails if they try.
This is how `product-principles.md` is mechanically guaranteed. Never weaken a
boundary rule to make an import compile; move the code instead.

## Imports & paths

- Use workspace package names / path aliases, never deep relative chains
  (`../../../`).
- Import from the file that owns a symbol, not through a re-export barrel
  (see `implementation.md`).

## Tooling

- Format and lint with the repo's configured toolchain via the package scripts;
  do not introduce a second formatter.
- **Rule frontmatter quoting:** YAML frontmatter keys (`globs`, `applyTo`,
  `description`, `paths`, `trigger`) MUST use **single quotes** (`'`), never
  double quotes. This keeps the files parseable by Copilot, Gemini, and Claude.
  Never swap `'` for `"` in a rule header.
- **Always keep the `applyTo` key** in rule frontmatter for Copilot
  compatibility.
