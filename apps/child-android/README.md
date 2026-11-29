# Kids (Android)

The child's app. It looks and works like the YouTube app, but nothing plays until
a parent approves it:

- **Home** shows only videos from approved channels, playlists and single videos.
- **Search** works, but every result is locked. The child taps **Ask to watch**
  or **Ask to subscribe**, and the request shows up in the parent web app.
- **Shorts and live streams** never appear and never play, even from an approved
  channel.
- **Downloads** keep approved videos on the phone (up to 480p) for offline
  watching. A download is deleted when the parent removes its approval.

The parent controls everything from the parent web app (`apps/parent-web`). The
phone only trusts a whitelist signed by the family's key, and checks that
signature itself.

## Put it on a phone

1. On a computer, open the parent web app and create the family.
2. Go to **Pair device** and press **Generate QR code**.
3. Copy `kids-<version>.apk` to the phone (USB, cloud drive or a chat with
   yourself) and open it. Android asks to allow installs from that app once;
   allow it, then install.
4. Open **Kids**, tap **Scan the code** and point the camera at the QR code.
   If the camera is not handy, **Copy code** on the parent web app and paste it
   into the box instead.

With a cable and USB debugging on, step 3 is `adb install kids-<version>.apk`.

Updates install over the old app as long as they are signed with the same key.
Pairing and downloads stay.

## Build

Needs JDK 21 and the Android SDK (platform 37.2, build tools 37).

```sh
./gradlew assembleKidsDebug      # app/build/outputs/apk/kids/debug, id app.theparentapp.kids.debug
./gradlew testKidsDebugUnitTest  # bundle signature and playback rules
./gradlew assembleKidsRelease    # signed when keystore.properties exists
./gradlew assembleHughRelease    # HughTube: same app, own name and icon
```

`keystore.properties` (gitignored) holds `storeFile`, `storePassword`,
`keyAlias` and `keyPassword`. Keep the keystore outside the repo and back it up:
without it, a new build cannot install over the old one.

Debug builds may talk plain `http` to `10.0.2.2` and `localhost`, so the
emulator can use a sync server running on the computer
(`SYNC_ENDPOINT=http://10.0.2.2:8787 bun run --cwd apps/sync-core dev`).

## How playback works

- `youtube/PlaybackGate.kt` is the only place that decides whether a video may
  play: approved video, approved channel, or a video in an approved playlist.
  Anything else is locked.
- `youtube/PlayerClient.kt` fetches the streams. NewPipe's extractor handles
  search, channel pages and playlists.
- `trust/BundleVerifier.kt` checks the parent's Ed25519 signature on the
  whitelist. `bun run vectors` regenerates its test vectors from the TypeScript
  core, so both sides agree byte for byte.
