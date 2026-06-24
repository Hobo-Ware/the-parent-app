---
trigger: model_decision
globs: 'apps/{parent-mobile,parent-web,child}/**'
description: 'UI conventions across native and web surfaces: thin screens, shared domain core, consumer-surface lockdown, and child-appropriate design. Read when touching an app UI.'
applyTo: 'apps/{parent-mobile,parent-web,child}/**'
---

# UI Surfaces

The UI layer sits on top of the domain core and is the lightest, most-native
tool per platform. Screens are thin: they render state and dispatch intent;
they do not contain business rules (those live in `packages/core`).

## Shared logic, per-platform UI

- Components are not shared across the native/web boundary (different rendering
  models). What *is* shared is the domain core and design tokens. Never
  re-implement a domain rule in a screen to avoid an import.
- Keep components focused and single-purpose. Extract complex logic into pure
  helpers. Prefer computed/derived values over extra mutable state.

## Consumer surfaces are locked down (see product-principles.md)

A consumer (child) surface:
- has **no** search bar, related/up-next rail, algorithmic feed, comments, or
  shorts-style discovery;
- never autoplays into non-whitelisted content;
- cannot import discovery/suggestion/curator packages - the dependency boundary
  forbids it, and that is by design;
- has no settings path that a child can use to widen access.

## Child-appropriate design

The consumer app is used by young children and trusted by parents. Design for
calm, not engagement: no dark patterns, no addictive mechanics, no nagging.
Large, simple, forgiving touch targets. Respect reduced-motion and accessible
contrast. Default to the quietest, safest presentation.

## State

- Keep view state minimal and derive what you can.
- Represent shareable/navigable UI state in the URL where the platform supports
  it, and replace rather than push history for transient state changes.
