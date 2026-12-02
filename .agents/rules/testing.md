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

## Waiting and flaky tests

- Never wait with a fixed sleep. Wait for the condition with a deadline.
- A flaky-test fix is proven only when the fixed test passes every run of a
  loop (say 30) and the same test with the fix removed fails some of them. Put
  both counts and the loop command in the PR body.
- A failure in code the branch changed is not a flake. Rerun a suspected flake
  once; if it fails the same way, name the test and the error and stop.

## Negative assertions need their precondition

"Not reachable by the child" only proves something while the thing that would
make it reachable is really there. Assert that precondition in the same test
(for example, the entry exists for the parent), or the check passes for the
wrong reason.

## Claiming something works

- A pass claim needs the command's own exit code, read without a pipe
  (`cmd > log 2>&1; echo $?`).
- Claim only what the check covered.
- A mocked test proves the code around the mock. Say what the mock replaced.
- A screen or interaction claim needs the input driven in the running app (a
  browser, an emulator or a phone) and a screenshot you looked at.
- "Fails on main too" needs the same failure on `origin/main`.
