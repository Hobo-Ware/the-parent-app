---
trigger: model_decision
globs: 'packages/core/**'
description: 'Conventions for the framework-agnostic domain core: the whitelist schema, validation, sync protocol, pairing, and CRDT state. Read when touching packages/core.'
applyTo: 'packages/core/**'
---

# Domain Core

`packages/core` is the single source of truth for what the whitelist *is* and
how it changes. It has **zero dependency on any UI framework, HTTP server, or
platform API** - it must compile and run identically in a native app, a web app,
a browser extension, and a backend.

## Rules

- **Schema first, types derived.** Define the validation schema, then infer the
  TypeScript type from it. Every entity that crosses a trust boundary (sync
  payload, stored bundle, imported pack) is parsed before it is trusted.
- **Polymorphic entries.** A whitelist entry is content-type-agnostic (e.g. a
  channel, a site, an app, a contact, a domain). Add new entry kinds by
  extending the discriminated union + schema, never by special-casing consumers.
- **Encode invariants as code, then test them.** The default-deny guarantees in
  `testing.md` are properties of this package. Expanding a container (channel ->
  videos, list -> items) happens at curate/sync time and is captured in the
  whitelist; a consumer never performs a live, algorithmic expansion.
- **State is convergent.** The whitelist replicates across devices and merges
  deterministically (CRDT). Scope the CRDT to the allowlist document; do not
  model unrelated app state with it. Merges converge - they do not resolve
  semantic conflicts for you, so design entries as add/remove operations rather
  than contended single fields.
- **No side effects here.** Network, storage, and transport live in adapters
  outside the core. The core takes data in and returns data out.
- **Persisted state: schema + port here, adapter outside.** For anything that
  outlives a process, the core owns a **versioned** schema, a `parse*` helper
  that returns null instead of throwing, and the storage interface
  (`load`/`save`). The platform implementation (localStorage, IndexedDB,
  `AsyncStorage`, a file) lives in the app and is injected. Rationale: stored
  blobs are untrusted input and a stale version must degrade to "absent" rather
  than half-restore. Anti-pattern: reading storage directly from a screen, or
  trusting a stored blob because *we* wrote it. Reference: `curatorState.ts`
  with `apps/parent-web/src/lib/curatorStateStore.ts`.
