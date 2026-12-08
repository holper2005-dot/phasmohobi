# Hollow Watch

A first-person paranormal investigation horror game for Android, inspired by the gameplay of Phasmophobia (original code and original procedural assets). Built from scratch with a custom **WebGL2 engine in JavaScript** and a thin **Kotlin WebView shell**. No Unity, Unreal or Godot.

**Current state: Milestone 1** — movement, touch controls, collision, lighting and flashlight shadows in a two-room test level. It is **not yet a game**: no ghost, no equipment, no objectives. See [STATUS.md](STATUS.md) for exactly what works and what was tested.

## Run it in a browser (desktop or phone)
```bash
npm run serve        # then open http://localhost:8080
```
Desktop: WASD move · Shift sprint · C crouch · E use · F flashlight · click the canvas for mouse look.
Add `?debug` to the URL for the FPS/position overlay and `?scale=0.7` to lower render resolution.

## Build the APK (no local Android setup needed)
1. Push this repository to GitHub.
2. Open the **Actions** tab → **CI** (runs automatically on push, or use *Run workflow*).
3. When the `android-apk` job finishes, download the **hollow-watch-debug-apk** artifact and unzip it.
4. Copy `app-debug.apk` to your phone and install it (allow "install unknown apps" when asked).

The Android build has never been compiled by the author's environment. If the job fails, open the log and fix or report the error.

To build locally instead: install Android Studio (JDK 17, SDK 34), then `gradle -p android assembleDebug`.

## Tests
```bash
npm test                 # unit tests (Node 22+)
pip install playwright pillow numpy && playwright install chromium
npm run e2e              # headless-browser test; writes screenshots to docs/screenshots
```

## Layout
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Roadmap: M2 house + doors · M3 ghost AI · M4 equipment · M5 investigation · M6 progression/Android polish · M7 optimisation · M8 environments · M9 multiplayer.

## Licence
Add your own licence before publishing. All textures are generated in code; there are no third-party assets.
