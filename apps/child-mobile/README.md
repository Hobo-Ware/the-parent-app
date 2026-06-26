# Child app (Expo / React Native)

The locked-down consumer player: a grid of only parent-approved videos, and a
player. No search, no related rail, no shorts, no autoplay into anything
unapproved. Built on RN/Expo because Android TV is an MVP target (see
`docs/MASTER-PLAN.md` §2.3).

> Status: scaffold. Runs on a simulator with demo data. Its CI tasks
> (build/typecheck/lint/test) are intentionally no-ops for now - this app is
> verified on-device, not by the headless pipeline. The brain it wires to
> (`@the-parent-app/child` `createChildSession`) is implemented and tested.

## Run it

From the repo root (deps are installed by the workspace `bun install`):

```bash
bun run --filter @the-parent-app/child-mobile dev
# then press i (iOS simulator) or a (Android emulator)
```

## What's wired vs next

- **Wired:** the locked grid + player UI, reusing the shared `core` (the
  whitelist + entry types) unchanged on React Native. Demo data is seeded in
  `src/demoWhitelist.ts`.
- **Next (on device, together):** pair by scanning the QR (camera), then drive
  the grid from `createChildSession().sync()` (verified pull) instead of the
  demo whitelist; Android TV focus/remote navigation.
