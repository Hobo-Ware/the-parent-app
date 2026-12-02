---
trigger: model_decision
globs: 'apps/child-android/**'
description: 'The Kotlin child app: build, Kotlin and Compose style, trust checks mirrored from the TS core, and device rules.'
applyTo: 'apps/child-android/**'
---

# Child App (Android)

The child app is native Kotlin with Jetpack Compose, built with Gradle from
`apps/child-android`. It is a consumer surface: read `ui.md` and
`product-principles.md` too. Package `app.theparentapp.kids`.

## Build and test

Needs JDK 21 and the Android SDK. Run from `apps/child-android`:

```sh
./gradlew testKidsDebugUnitTest   # unit tests: run before every push that touches this app
./gradlew assembleKidsDebug       # debug APK
./gradlew assembleKidsRelease     # signed when keystore.properties exists
```

CI runs `testKidsDebugUnitTest assembleKidsDebug assembleHughDebug`. Two
flavors share one codebase: `kids` and `hugh` (own name and icon). A change
must build for both.

`keystore.properties` and the keystore stay outside git. Without the same key,
an update cannot install over the old app.

## The TS core is the source of truth

The phone checks the family's signature on every whitelist bundle itself
(`trust/`). That code mirrors `packages/core` in Kotlin, so the two must agree
byte for byte.

- Shared test vectors come from the TS core:
  `bun run vectors` (in `apps/child-android`) regenerates
  `app/src/test/resources/bundle-vectors.json`, and `BundleVerifierTest` checks
  the Kotlin side against it.
- Any change to bundle format, canonical JSON, signing or pairing in
  `packages/core` regenerates the vectors and runs the Kotlin tests in the same
  change.
- Never relax a trust check on the phone to make something work. An unsigned,
  wrongly signed or tampered bundle shows nothing.

## Kotlin and Compose style

The code principles apply, in Kotlin terms:

- Rules (what is allowed, what plays, history and watch-time maths) are pure
  functions with unit tests. Android services, storage, network and the clock
  are passed in or kept at the edges (`AppGraph.kt` wires them).
- `val` over `var`; read-only collections; `data class` + `copy()` for state.
- Never `!!`. Use `?.`, `?:` or an early return.
- `sealed`/`enum` types with exhaustive `when` (no `else`) for fixed sets of
  cases.
- Screens are thin: a `ViewModel` holds state, composables take state and
  callbacks. Hoist state; no business rules in composables.
- No allocations in draw or per-frame lambdas. Wrap costly derived values in
  `remember` or `derivedStateOf`.
- Default to no comments, same as the rest of the repo.

## Working with devices

- Other phones and emulators may be connected to adb. Run `adb devices -l`
  first and pass `-s <serial>` on every command.
- Debug builds may talk plain `http` to the computer (`10.0.2.2`, `localhost`)
  so an emulator can use a local sync server; see `docs/local-loop.md`. Release
  builds never allow cleartext traffic.
- A screen or playback claim needs the app driven on an emulator or phone and
  a screenshot you looked at.

## Playback and distribution

- Playback, search and downloads go through NewPipe's extractor. This is the
  owner's decision (2026-12-02): keep NewPipe, and the app is sideload only.
- Never add a store listing, store SDK or store-only build step, and never
  swap NewPipe for the YouTube IFrame player, unless the owner asks.
- Releases ship as signed APKs (`assembleKidsRelease`, `assembleHughRelease`).
