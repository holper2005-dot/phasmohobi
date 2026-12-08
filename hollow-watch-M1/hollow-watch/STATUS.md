# STATUS — Hollow Watch

Milestone: **M1 — engine foundation, player controller, touch controls** (v0.1.0)

Legend: ✅ tested here · 🟡 implemented, NOT tested here · ❌ not implemented

## How things were tested
- **Unit tests** (`npm test`, Node 22): 24 tests, all passing.
- **Browser e2e** (`python3 tools/e2e.py`, headless Chromium, software WebGL2): 13 checks, all passing, including real multi-touch through the Chrome DevTools protocol.
- **Not testable in the build environment:** Android shell compile, CI, real phone performance, touch feel, audio. Items depending on these are 🟡.

## Implemented
| Feature | Status | Notes |
|---|---|---|
| Fixed-timestep deterministic simulation (60 Hz) | ✅ | Same inputs → same state hash; snapshot JSON round-trips |
| Seeded RNG (all gameplay randomness goes through it) | ✅ | |
| First-person movement, acceleration, diagonal normalisation | ✅ | |
| Sprint + stamina (drain, exhaustion lockout, regen) | ✅ | Values are approximations of the reference game, not measured |
| Crouch (smooth camera, slower speed, sprint disabled) | ✅ | No ceiling check when standing up under low ceilings |
| Collision (circle vs AABB, sliding, doorway, furniture) | ✅ | Flat floors only; no stairs yet |
| Input sanitising (NaN/Infinity ignored) | ✅ | Needed for future network clients |
| Touch controls: floating stick, drag-look, Sprint/Crouch/Use/Light buttons | ✅ (emulated multi-touch) | 🟡 on a real phone: sensitivity and ergonomics unverified |
| Keyboard + mouse controls (desktop dev) | ✅ keyboard · 🟡 mouse-look (pointer lock not exercised) | |
| WebGL2 renderer: textured, per-pixel point lights, fog, tone mapping | ✅ | Procedural textures, no external assets |
| Flashlight beam with real-time shadow map (1024², hardware PCF) | ✅ visual check (screenshots) | No automated shadow-correctness assertion |
| Flickering light | 🟡 | Runs; not asserted |
| Session seam (`LocalSession`) for future multiplayer | ✅ | Interface only; no networking |
| Event queue in the sim (`interact`, `flashlight`) | ✅ | Events are emitted; nothing consumes `interact` yet |
| Android WebView shell, Gradle config, GitHub Actions APK build | 🟡 | **Never compiled.** First CI run may need a fix |

## Not implemented (later milestones)
- ❌ Doors, interactable objects, the "Use" button does nothing yet (M2)
- ❌ Real house layouts, more rooms, basement/stairs (M2, M8)
- ❌ Ghost AI, hunting, events, ghost types (M3)
- ❌ Equipment: EMF, thermometer, UV, spirit box, video camera, ghost book; flashlight as equipment (battery, animation, sound) (M4)
- ❌ Evidence, journal, objectives, ghost identification (M5)
- ❌ Sanity, inventory, death/mission failure, rewards, save/load (M5–M6)
- ❌ Audio of any kind (footsteps, ambience, equipment) 
- ❌ Player-vs-player collision, voice chat, any networking (M10; only architecture exists)
- ❌ Occlusion culling, LODs, graphics presets, post-processing (grain, etc.) (M7)
- ❌ Release signing, app icon, Play Store packaging

## Known limitations / risks
- Headless FPS numbers come from a software renderer and say nothing about phone performance.
- The `Light` button is a bare beam toggle, not the finished flashlight equipment.
- Gradle/AGP/Kotlin versions in `android/` were chosen from knowledge, not verified against current releases.
