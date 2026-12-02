---
trigger: glob
globs: '**'
description: 'Functional style, immutability, simplicity, function design (single responsibility, object params, dependency injection), type safety, and comment discipline.'
applyTo: '**'
---

# Code Principles

## Functional first

- Prefer pure functions: same input -> same output, no hidden side effects.
- Minimize mutation; favor immutable data.
- **Push side effects to the edges.** Network, storage, platform APIs, logging,
  and rendering belong in outer layers (apps, handlers, workers). The core does
  data transformation only.

## Immutability

- Prefer `const` over `let`. Need a new value? Make a new binding.
- Prefer `map` / `filter` / `reduce` over mutating loops - but use a plain loop
  when it genuinely reads clearer. Readability wins over cleverness.
- Use `readonly` types (`Readonly<T>`, `ReadonlyArray<T>`, `ReadonlyMap`,
  `ReadonlySet`) where they communicate intent.

```ts
// Avoid
let out = [];
for (let i = 0; i < items.length; i++) out.push(transform(items[i]));

// Prefer
const out = items.map(transform);
```

## Early exits

Check error/edge conditions first and return early. Kill happy-path nesting.

```ts
function process(input: Input | null) {
  if (!input) return null;
  if (!input.isValid) return null;
  return transform(input);
}
```

## Code smells to avoid

- **Nested conditionals.** Extract into named functions; use guard clauses.
- **God functions.** One function, one reason to change.
- **Abstraction leaks.** A layer hides its implementation fully or it is not a
  boundary.

## Function design

- **Single responsibility.** Name the function for the one thing it does.
- **3+ parameters -> one object parameter.** Self-documenting, order-independent,
  easy to extend.
- **Dependency injection.** Pass collaborators (clients, stores, db handles) as
  parameters; do not instantiate them inside. This is what makes functions
  testable without mocking. Type the dependency by interface.

```ts
// Avoid
export function fetchEntry(id: string) {
  const api = new ApiClient();
  return api.get(id);
}

// Prefer
export function fetchEntry({ api, id }: { api: ApiClient; id: string }) {
  return api.get(id);
}
```

## Declaration order

Declare helpers above the functions that call them. Files read top-down; never
rely on hoisting to place a helper after its caller.

## Type safety

- Strict TypeScript. No `any` - use specific or utility types.
- **No non-null assertion (`!`).** Handle `null`/`undefined` explicitly with
  optional chaining, nullish coalescing, or guard clauses.
- Prefer `array.at(i)` over `array[i]` - `.at()` returns `T | undefined`, which
  is the honest type.
- **Validate at boundaries with a schema, derive types from it** (schema first,
  then infer the type). Untrusted input - network responses, stored bundles,
  sync payloads - is parsed before it is trusted.
- **Make lists of cases exhaustive.** A `Record<Union, X>` map, or a `switch`
  whose default assigns to `never`, so adding a member breaks the build until
  every consumer handles it.

## Simplicity

Simple code is maintainable code. Favor readability over cleverness. If a
solution feels complex, step back and reconsider before committing to it. Don't
over-engineer for needs that do not exist yet.

## Comment discipline

**Default: write no comment.** Readable code carries intent through identifiers,
types, and structure. If a comment is needed to explain *what* code does, the
code is the problem - rewrite it clearer first.

A comment signals a **code smell or a non-obvious constraint**, not narration.

Do NOT write:
- Restatements (`// fetch the user`, `// loop over entries`).
- Step labels (`// Step 1`, `// First, ...`).
- History/provenance (`// replaces the old loop`, `// refactored from X`) - that
  belongs in the commit message / PR body.
- Justifications of a trade-off inline ("this is fine because..."). Fix the code
  or move it to the PR.

Acceptable:
- A hidden constraint not visible in the code (platform quirk, protocol
  requirement).
- A non-obvious invariant that cannot be made self-evident by rewriting.
- A workaround for a known external bug, with a link.

Before finishing, re-read every comment you added and delete any a reader with
the diff + PR description would not need.
