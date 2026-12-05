---
trigger: glob
globs: '**'
description: 'Non-negotiable product principles for a whitelist-first, child-safe system. Every change must honor these. Apply to all files.'
applyTo: '**'
---

# Product Principles (non-negotiable)

These outrank convenience, cleverness, and even feature requests. If a task
appears to violate one, stop and surface the conflict instead of coding around
it.

## 1. Default-deny

The data model has no blocklist. Nothing is consumable until it is explicitly
allowed. An empty whitelist means a child sees nothing. Never add a code path
that makes unapproved content reachable "by default", "as a fallback", or
"temporarily".

## 2. Curator / Consumer split

Two trust levels. The **parent (curator)** app is authenticated and
write-capable. The **child (consumer)** app is read-only against the whitelist
and has no privileged actions. Never give a consumer surface a write path to the
whitelist or an auth escalation.

## 3. Suggestions are parent-only; the child gets locked search

Discovery, ranking, and recommendations exist **only** in curator surfaces. A
consumer surface has no related/up-next rail, no algorithmic feed, and no
autoplay into non-whitelisted content. Code that generates or ranks candidates
must be unreachable from any consumer bundle, enforced by dependency
boundaries (`project.md`). If you can import a suggester from a consumer app,
that is a bug, not a shortcut.

A consumer surface **may** offer locked search, so a child can find something
and ask for it:

- Every result that is not already approved shows as locked and never plays.
  The only action on a locked result is a request to the parent ("Ask to
  watch", "Ask to subscribe").
- Search adds no ranking, suggestions or "more like this" of our own. A
  blocklist may hide known-bad queries and results; it only removes, and access
  still needs the parent's approval.
- Shorts and live streams never appear.
- The search text stays on the device: it is never sent to the parent, our
  server, or logged. A request carries only the item asked for.

## 4. No surveillance of the child

We build guardrails, not a spy tool. Consumer apps collect no behavioral data
shipped to third parties, no message scanning, no watch-shaming analytics.
Telemetry is limited to anonymous health signals (sync status, playback errors).
Never add a feature that reports a child's activity to anyone, including the
parent, beyond what is strictly required for the guardrail to function.

One exception, for insight rather than tracking: a paired device may send the
parent its total play time per channel per day, kept for 30 days and then
deleted. No video ids, no times of day, no search text. Anything finer than a
per-channel total is still surveillance.

## 5. Hosted sign-in, open source code

The hosted parent app signs in with hobopass, the shared Hoboware sign-in
server, and every family is owned by a hobopass account. Owner, 2026-12-05:
"Shared server for all three". On self-hosting: "As I said I don't understand
why we're worrying about self hosted that is something people can do themselves".
Earlier, self-hosting is "just open source, we build for our Cloudflare hosting".

- The code is open source (AGPL-3.0). Anyone can adapt it to run elsewhere, but
  we do not promise or maintain a self-host path.
- The child side never needs hobopass: pairing, syncing and the kids app work
  with only a pairing token.
- The parent link and recovery code still open a family without a passkey.

## 6. Write business logic once

All domain logic lives in the framework-agnostic core (`packages/core`) and is
consumed identically by every UI/runtime. No domain rule may be duplicated or
re-implemented inside a UI layer, a route handler, or a platform shim. If you
need a rule in two places, it belongs in the core.

## Safety posture

This is software used by children and trusted by parents. Bias every ambiguous
decision toward the safer, more private, more conservative option. When unsure
whether something could expose a child to unapproved content or leak their data,
treat it as if it does until proven otherwise.
