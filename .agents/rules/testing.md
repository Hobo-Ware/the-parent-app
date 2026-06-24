---
trigger: glob
globs: '**/*.{test,spec}.{ts,tsx}'
description: 'Testing philosophy and organization: test pure logic, colocate, test behavior not implementation, use dependency injection over mocks.'
applyTo: '**/*.{test,spec}.{ts,tsx}'
---

# Testing Guidelines

## Philosophy

- **Test pure functions and the domain core.** That is where business rules and
  data transformations live, and they test cleanly without mocks.
- **Test behavior, not implementation.** Assert what the code does, not how.
- **Side effects belong in integration tests**, not unit tests. Achieve this by
  injecting dependencies (see `code-principles.md`) so the unit under test takes
  a fake/stub handle as a parameter instead of reaching for global mocks.

## Whitelist invariants are first-class tests

Because the system is default-deny, the core's safety guarantees must be proven
by tests, not assumed:
- An empty whitelist yields zero consumable items.
- Only explicitly approved entries are ever reachable by a consumer.
- No input produces a consumable item that is absent from the whitelist.

Treat these as regression guards - prefer property-based tests where it fits.

## Organization

- **Colocate unit tests** next to the source file (`foo.ts` -> `foo.test.ts`).
- **Integration tests** live under a dedicated `tests/` (or `integration/`)
  directory and group related cases together.
- Name the unit under test in the top-level `describe` (optionally prefixed by
  kind, e.g. `core:`, `util:`). Write `it` titles as sentences
  (`should reject an unpaired client`).

## Mocking external services

When a test must stand in for an external service (a content API, the sync
transport), prefer a request-level fake/fixture over monkey-patching `fetch`.
Keep raw-response fixtures and post-transform expected values separate so a
mapper change updates one side only.
