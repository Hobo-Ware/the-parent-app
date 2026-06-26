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

## Running on bun (gotchas, already handled)

Expo assumes a hoisted node_modules; bun's nested `.bun` store needs a little
help. All of this is configured in `metro.config.js` + `package.json` already:

- **Keep Metro's hierarchical lookup ON** (do not set
  `resolver.disableHierarchicalLookup = true`) so Metro can walk bun's nested
  store and find Expo's deep transitives.
- **`resolver.unstable_enablePackageExports = true`** so Metro honors the
  workspace packages' `exports` maps (e.g. `@the-parent-app/core/entry`).
- A few Expo packages are declared as **explicit deps** (`expo-asset`,
  `expo-modules-core` via expo, `babel-preset-expo`, `@babel/runtime`) so they
  resolve from the project under bun.
- Run from this folder with a real TTY (`bunx expo start`), not piped through
  `bun run --filter ...` (which is non-interactive and dies on prompts). Add
  `-c` to clear the Metro cache after dependency changes.

## What's wired vs next

- **Wired:** the locked grid + player UI, reusing the shared `core` (the
  whitelist + entry types) unchanged on React Native. Demo data is seeded in
  `src/demoWhitelist.ts`.
- **Next (on device, together):** pair by scanning the QR (camera), then drive
  the grid from `createChildSession().sync()` (verified pull) instead of the
  demo whitelist; Android TV focus/remote navigation.
