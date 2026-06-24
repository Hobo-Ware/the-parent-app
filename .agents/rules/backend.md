---
trigger: model_decision
globs: 'apps/sync-core/**'
description: 'Backend (sync) conventions: one codebase for managed-cloud and self-host, thin handlers, frugal free-tier-first design, and connection discipline. Read when touching the backend.'
applyTo: 'apps/sync-core/**'
---

# Backend / Sync Core

The backend is a thin sync relay, not the brains. The brains are in
`packages/core`, which runs on the client. The backend stores and relays signed
deltas and serves the curator's discovery requests.

## One codebase, two targets

The same server code must run on the managed cloud (edge runtime) and on a
self-hoster's machine (Node + local DB). Keep runtime-specific details behind
small adapters; never fork business logic per target. The portable layer is the
HTTP framework + the query layer; the swappable layer is the binding to storage.

## Keep handlers thin (orchestrate, don't implement)

A handler extracts and validates input, calls a pure function / query, shapes
the response, and handles not-found and error cases. No business rules inline.

```
extract params -> validate -> call query/core -> map result -> respond
```

- Validate untrusted input against a schema at the boundary.
- Reject unauthorized/unpaired clients explicitly and early.
- Return a clear not-found rather than leaking internals.
- Wrap handlers so errors are caught and reported consistently.

## Connection discipline

- Acquire data connections through the shared accessor; pass the handle to
  functions as a parameter (dependency injection), never instantiate ad hoc.
- Separate read and write access paths; do not issue writes on a read path.
- Process a batch of messages **sequentially** within one connection context
  parallel fan-out can exhaust the connection pool.

## Frugal by default (free-tier-first)

Infrastructure must survive on the free tier until revenue justifies more, so
**every request counts**:
- Local-first does the work; the cloud is touched only a handful of times per
  family per day. Do not add chatty endpoints or background polling.
- Prefer push over poll for sync; idle connections must not consume budget.
- Cache aggressively; serve static and bundle downloads from object storage with
  no egress cost.
- Heavy third-party API calls are the client's responsibility where possible,
  and are cached server-side where shared. Prefer cheap calls over expensive
  search; rate-limit per account.
- Add a guardrail/alert before any usage ceiling; never silently exceed a limit.
