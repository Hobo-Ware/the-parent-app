# The Parent App

A free and open-source, **whitelist-first** suite of parental-control tools.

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

> Status: early scaffolding. This commit seeds the contributor + AI-agent
> instructions and the master plan. Code follows.

## Repository conventions

This repo uses a single source of truth for coding standards and product rules,
consumed by every assistant (Claude, Copilot, Gemini) and by humans:

- **`.agents/rules/`** - the rules. Core rules apply everywhere; domain rules
  load on demand.
  - `project.md`, `product-principles.md`, `code-principles.md`,
    `implementation.md`, `testing.md` - always-on baseline.
  - `domain-core.md`, `backend.md`, `ui.md`, `safety-compliance.md` - per-area.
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
