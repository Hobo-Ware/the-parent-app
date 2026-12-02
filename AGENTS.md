# Always-loaded core (small, project-wide)

@.agents/rules/project.md

@.agents/rules/product-principles.md

@.agents/rules/code-principles.md

@.agents/rules/implementation.md

@.agents/rules/testing.md

# Domain rules - load on demand

Domain-specific rules are NOT auto-imported, to keep baseline context small.
Read the matching file with the Read tool when the work enters that area
(`CLAUDE.md` holds the routing map). Re-read after long gaps if context was
compacted.

- `domain-core.md` - the framework-agnostic domain core: whitelist schema,
  validation, sync protocol, pairing, CRDT state (`packages/core`).
- `backend.md` - sync backend: managed-cloud + self-host one codebase, thin
  handlers, frugal free-tier design (`apps/sync-core`).
- `ui.md` - app UI surfaces: thin screens, consumer-surface lockdown,
  child-appropriate design (`apps/*`).
- `android.md` - the Kotlin child app: build, Kotlin and Compose style, trust
  checks mirrored from the TS core (`apps/child-android`).
- `safety-compliance.md` - child-safety + privacy constraints. Read whenever a
  change touches personal data, telemetry, a third-party SDK, or auth.

See also `.agents/product-context.md` for who we serve and the design feel.
