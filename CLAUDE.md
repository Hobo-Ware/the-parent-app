Before implementing anything, identify which domain you are working in and read
the matching rule file from `.agents/rules/` (only the core rules auto-load via
AGENTS.md; domain rules load on demand):

- Domain core - whitelist schema, validation, sync protocol, pairing, CRDT
  (`packages/core/**`): read `domain-core.md`.
- Backend / sync - Cloudflare-Workers + self-host server, handlers, frugality
  (`apps/sync-core/**`): read `backend.md`.
- App UI - parent/child screens, components, consumer lockdown (`apps/*/**`):
  read `ui.md`.
- Kotlin child app (`apps/child-android/**`): read `android.md` as well as
  `ui.md`.
- Anything touching personal data, telemetry, a third-party SDK, or auth: read
  `safety-compliance.md` regardless of domain.
- All other source code: `project.md`, `product-principles.md`,
  `code-principles.md`, `implementation.md`, `testing.md` (always-on baseline,
  already loaded as core).

The non-negotiable product rules live in `product-principles.md` - when a task
seems to conflict with one (default-deny, curator/consumer split, parent-only
suggestions, no child surveillance, hosted sign-in, write-logic-once), stop and
surface the conflict instead of coding around it.

@AGENTS.md
