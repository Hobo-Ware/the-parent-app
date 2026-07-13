---
trigger: glob
globs: '**'
description: 'How to approach implementation: search existing patterns first, naming, module/export conventions, and the duty to document new patterns abstractly.'
applyTo: '**'
---

# Implementation Approach

## Before writing code

1. **Search for existing patterns first.** This repo has conventions - find and
   follow them. Look for similar functionality nearby, reusable helpers in
   `packages/`, and the matching domain rule file.
2. **Prefer real files as examples** over abstract descriptions when learning a
   pattern.
3. **Clarify before guessing.** If two interpretations are plausible (which data
   is needed, single vs multiple calls, performance constraints, does it touch a
   consumer surface), surface both rather than picking silently.

## Naming

- **PascalCase**: components, interfaces, type aliases.
- **camelCase**: variables, functions, methods.
- **ALL_CAPS**: global constants only (not locals).
- Component files PascalCase; utility/helper and type files match their primary
  export.

## Modules & exports

- **One primary export per file, named like the file.** `pairDevice.ts` exports
  `pairDevice`; `WhitelistEntry.ts` exports the `WhitelistEntry` type.
- **Local helpers inside a file are fine** as long as they stay unexported.
  Promote a helper to its own file only when a second module needs it.
- **No barrel files.** Do not add `index.ts` whose only job is re-exporting
  siblings. Import from the file that owns the symbol. Barrels hurt
  tree-shaking and jump-to-definition, invite circular imports, and hide where
  a symbol really lives. If an existing barrel is the only public surface,
  prefer removing it over extending it.
- Colocate tests next to source (`foo.ts` -> `foo.test.ts`).

## Keep orchestration thin, logic pure

Entry points (workers, route handlers, app screens) orchestrate: they extract
input, call pure functions, and shape output. They do not contain business
rules. If a handler is growing branches of domain logic, extract it into the
core or a pure helper.

## After writing code: keep the record current

- **Progress ledger.** After a meaningful unit of work (a feature, a phase step,
  a notable fix), add a dated line to `docs/PROGRESS.md` and tick its status. It
  is the "where are we" companion to `docs/MASTER-PLAN.md`.
- **Document new patterns.** When you establish a pattern that is new or extends
  a convention, **update the rules so future-you benefits.** Triggers: you wrote
  2+ similar helpers, you extracted shared logic, you set a naming/signature
  convention, or you fixed a recurring mistake.

- General pattern -> this file or `code-principles.md`.
- Domain-specific -> the matching domain rule file.

**Keep documented examples abstract (critical):**
- Do not paste real code with concrete names. Use placeholders (`entry`,
  `field`, `handle`), show structure, not implementation.
- Link 1 - 2 real files as reference implementations instead of inlining them.
- Use the minimum snippet that conveys the pattern, and state the rationale
  (why - perf, safety, consistency), plus the anti-pattern to avoid.
