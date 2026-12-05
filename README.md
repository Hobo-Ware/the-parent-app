# The Parent App

A free and open-source, **whitelist-first** suite of parental-control tools.

Website: https://theparentapp.hoboware.dev · Kids app: [latest APK](https://github.com/Hobo-Ware/the-parent-app/releases/latest/download/kids.apk)

> *Volition [Medium]:* You cannot filter the whole world. The world is too
> large and too loud, and it was never going to ask your permission. But you can
> build one good, quiet room inside it - and decide, with your own two hands,
> what gets to come in.

The whole system is **default-deny**: nothing is consumable by a child until a
parent explicitly curates it in. There is no blocklist to maintain and no
cat-and-mouse with bad content - everything is blocked until allowed. This is
not fear. It is the calm authority of a parent who decided the world needs an
invitation before it reaches their kid.

Parents curate; children consume; suggestions are shown only to parents;
children are never surveilled.

## What's here

The first tool is a whitelist-only video app for kids:

- **Parent web app** (`apps/parent-web`) - the parent finds channels,
  playlists and videos, approves them, answers the child's requests, pairs
  phones and sees watch time.
- **Kids app for Android** (`apps/child-android`) - plays only what the parent
  approved, with offline downloads. The phone only trusts a whitelist signed by
  the family's key and checks the signature itself. See its
  [README](apps/child-android/README.md) to put it on a phone.
- **Sync server** (`apps/sync-core`) - a thin relay for signed whitelists,
  pairing and requests. Runs on Cloudflare Workers. The hosted parent app signs
  in with hobopass, the shared Hoboware sign-in server. Running it elsewhere
  means adapting the open source code ([notes](docs/self-hosting.md)).

All the rules live in a shared TypeScript core (`packages/core`) that every app
builds on. Progress is logged in [docs/PROGRESS.md](docs/PROGRESS.md).

## Run it

You need [bun](https://bun.sh). The Android app also needs JDK 21 and the
Android SDK.

```sh
bun install
bun run check     # lint + typecheck + test + build, what CI runs
```

Running the parent app, the sync server and a phone together on one computer
is described in [docs/local-loop.md](docs/local-loop.md).

## Repository conventions

This repo uses a single source of truth for coding standards and product rules,
consumed by every assistant (Claude, Copilot, Gemini) and by humans:

- **`.agents/rules/`** - the rules. Core rules apply everywhere; domain rules
  load on demand.
  - `project.md`, `product-principles.md`, `code-principles.md`,
    `implementation.md`, `testing.md` - always-on baseline.
  - `domain-core.md`, `backend.md`, `ui.md`, `safety-compliance.md`,
    `android.md` - per-area.
- **`AGENTS.md`** - imports the core, lists the domain rules.
- **`CLAUDE.md`** - routes a task to the right domain rule, then imports
  `AGENTS.md`.
- **`.github/copilot-instructions.md`** - symlink into `.agents/rules/` so
  GitHub Copilot reads the same baseline.
- **`.agents/product-context.md`** - who we serve and the design feel.

Start with `.agents/rules/product-principles.md` - those rules are
non-negotiable and outrank everything else.

## Plan

The architecture, tech-stack rationale, business model, and roadmap live in
[`docs/MASTER-PLAN.md`](docs/MASTER-PLAN.md).

## License

[AGPL-3.0](LICENSE). The hosted service runs the same code as this repository.
