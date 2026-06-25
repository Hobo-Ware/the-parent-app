# Contributing to The Parent App

Thanks for helping build a calmer, safer corner of the internet for kids.

## Before you start

1. Read [`.agents/rules/product-principles.md`](.agents/rules/product-principles.md).
   Those rules are non-negotiable and outrank everything else. If a change seems
   to conflict with one, open an issue and surface the conflict - don't code
   around it.
2. Skim the rule that matches your area in [`.agents/rules/`](.agents/rules/).
   The same rules guide humans and AI assistants alike.

## Toolchain

- **[Bun](https://bun.sh)** is the package manager, runtime, and test runner.
- **[Turborepo](https://turbo.build)** orchestrates tasks across the workspace.

```bash
bun install
bun run check     # lint + typecheck + test + build (what CI runs)
# or individually:
bun run lint
bun run typecheck
bun run test
bun run build
```

## Conventions

- **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`,
  `test:`, `perf:`). One logical change per commit.
- The default-deny boundary is enforced by lint: consumer (child) apps cannot
  import curator-only packages. If lint stops you, that is the design working;
  move the code, don't weaken the rule.
- **Plain hyphens only - no em or en dashes** in code, commits, copy, or docs.
  See `.agents/rules/project.md`.
- Add a changeset (`bun run changeset`) when you change a published package.

## Pull requests

Keep them focused. Every changed line should trace to the stated goal. Describe
the *why* in the PR body, not in code comments.
