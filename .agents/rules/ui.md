---
trigger: model_decision
globs: 'apps/{parent-mobile,parent-web,child-android}/**'
description: 'UI conventions across native and web surfaces: thin screens, shared domain core, consumer-surface lockdown, and child-appropriate design. Read when touching an app UI.'
applyTo: 'apps/{parent-mobile,parent-web,child-android}/**'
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
- has **no** related/up-next rail, algorithmic feed, comments, or
  shorts-style discovery;
- may have locked search: unapproved results show locked, never play, and
  only offer a request to the parent (see `product-principles.md` section 3);
- never autoplays into non-whitelisted content;
- cannot import discovery/suggestion/curator packages - the dependency boundary
  forbids it, and that is by design;
- has no settings path that a child can use to widen access.

## Child-appropriate design

The consumer app is used by young children and trusted by parents. Design for
calm, not engagement: no dark patterns, no addictive mechanics, no nagging.
Large, simple, forgiving touch targets. Respect reduced-motion and accessible
contrast. Default to the quietest, safest presentation.

## Theming & tokens (required)

Every surface must be theme-ready. The token system has two layers:

- **Primitive palette** - raw values (a neutral scale, accent scale, danger).
  Never referenced directly by a component.
- **Semantic tokens** - `--bg`, `--surface`, `--surface-2`, `--ink`,
  `--ink-soft`, `--line`, `--accent`, `--accent-soft`, `--on-accent`,
  `--danger`, `--shadow-*`, `--radius-*`, `--border-width`, etc. Components use
  **only** these. The palette maps into them per theme.

Rules:
- **No literal colours, radii, or shadows in components.** Reference a semantic
  token. The rare functional exception (a QR code's white quiet zone, an opaque
  media overlay) must carry a one-line comment saying why.
- **Support light, dark, and high-contrast**, plus a `system` mode that follows
  `prefers-color-scheme`. Themes are applied via `data-theme` on the document
  root; the choice is persisted.
- New UI must look correct and meet **WCAG AA contrast** in every theme - check
  dark and contrast, not just light. Never hardcode a colour that only works in
  one theme.
- Respect `prefers-reduced-motion` (disable transitions/animations).
- Reference implementation: `apps/parent-web/src/styles/{palette,theme,base}.css`
  and `src/lib/theme.ts`.

## Motion (required)

Make size and content changes feel smooth, never abrupt. Content must not pop,
snap, or jump.

- **Animate layout/size changes** - sidebar collapse, panel resizes, show/hide -
  with short eased CSS transitions on the changing property (width, height,
  transform, opacity).
- **Animate enter/exit/reorder** of list items and view switches with framework
  transitions (fade / scale) and FLIP-style reordering, so neighbours glide into
  place instead of teleporting.
- **Keep it quick and calm:** ~120-300ms, ease-out. This is a kids-adjacent,
  calm product - motion should feel gentle, not flashy.
- **Always respect `prefers-reduced-motion`** - disable transitions/animations
  (the end state must still be correct without them).
- Reference: the parent dashboard's sidebar width transition, view crossfade,
  and the discovery grid's scale-out + flip reorder.

## State

- Keep view state minimal and derive what you can.
- Represent shareable/navigable UI state in the URL where the platform supports
  it, and replace rather than push history for transient state changes.
