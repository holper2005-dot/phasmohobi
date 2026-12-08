# Architecture

```
web/                      the game (runs in any WebGL2 browser and in the Android WebView)
  src/sim/                PURE simulation: no DOM, no rendering, no Math.random
  src/engine/             WebGL2 renderer, geometry, procedural textures, math
  src/input/              keyboard + touch -> one command per tick
  src/game/               level data and the Session seam
  src/main.js             fixed-timestep loop wiring it all together
android/                  Kotlin WebView shell; copies web/ into the APK as assets
tests/unit/               Node tests for sim + math
tools/e2e.py              headless-browser test
```

## Design rules (multiplayer-ready)
1. **Sim is separate from presentation.** `Sim.step(commands)` is the only way state changes.
2. **Commands in, snapshots out.** Input is reduced to a small serialisable command per player per tick. State snapshots are plain JSON.
3. **Player ids everywhere.** State lives in `Map<id, player>`, stepped in id order, never "the player" singleton.
4. **Seeded RNG owned by the sim.** The host picks the seed (ghost type, events). `Math.random` is banned in `src/sim`.
5. **Don't trust input.** Commands are sanitised in the sim (NaN, range clamps) because remote clients will be untrusted.
6. **Session seam.** The renderer/HUD only use `session.local`, `session.prev`, `session.tick()`. A networked session can replace `LocalSession` without touching them.

## Multiplayer plan (not implemented)
Host-authoritative, up to 4 players. The host runs the sim and the ghost AI; clients send commands and receive snapshots, with client-side prediction for the local player and interpolation for remote players. Transport would be WebRTC data channels or WebSocket via a relay. Determinism is only used for tests and desync detection, not lockstep.

## Renderer
Forward renderer, one draw call per material. Per-pixel lighting from up to 4 point lights plus a shadow-mapped spot flashlight. Exponential fog, Reinhard tone mapping, gamma-correct textures. Rendering uses interpolated positions between sim ticks.
