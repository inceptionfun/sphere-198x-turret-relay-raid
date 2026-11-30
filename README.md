# SPHERE-198X: TURRET RELAY RAID

GAME OVER 2026 Game Jam — Decentraland SDK 7 vertical slice.

5-minute turret relay raid against the Core Leviathan: sprint between 8 color-coded turrets, manage heat, break the rotating Aegis Arc with Cyan EMP, burn hull with Orange Plasma, clear drones with Green Flak, and flank with the Violet Railgun.

## Reference preview
![SPHERE-198X concept turnaround](assets/reference/turnaround_d7653b6c.webp)

![SPHERE-198X in-world preview](images/scene-thumbnail.jpg)

## Layout
- Parcels: 2x2 (32m x 32m)
- Arena center: (16, 2, 16)
- Deck: orbital ring, inner R = 9.2m, outer R = 15.6m, `RADIAL_SCALE = 2.0`
- Boss Sphere: (16, 7.6, 16)
- Limbo balcony: (3.6, 15, 3.2)
- Turrets: 8 slots on R = 11.6m

## Controls
- `E` — interact with nearest turret / switch turret
- Turrets fire automatically at the boss while active
- `F4` — debug panel

## Build
```bash
npm install
npm run build
```

## ✅ Implemented (vertical slice)
- [x] Orbital deck 15×24 at `(8, 1, 15)` — GLB ring with 24 segments, floor grates, inner/outer railings, two green radar consoles, scaffold watchtower.
- [x] 8 color-coded turrets on exact positions: 2 Cyan EMP, 2 Orange Plasma, 2 Yellow Kinetic, 1 Green Flak, 1 Violet Railgun.
- [x] Turret interaction by click (`OnPointerDown`) or `E`; projectiles and audio cues on fire.
- [x] Heat gauge 0→100% over ~4.5s, overheat for 6s with steam/spark burst and forced turret swap.
- [x] Boss Sphere 6000 HP at `(16, 7.6, 16)` — GLB hull, reactor lenses, rotating 120° Aegis shield.
- [x] Cyan EMP breaks the shield; Orange Plasma high hull damage; Yellow Kinetic rapid fire; Violet Railgun 2.5× crit.
- [x] Mortar strikes every 5s: red warning circle for 2.2s on the most active turret pad.
- [x] Phase 2 (<65%): sweeping ground laser + seeker drone waves cleared by Green Flak.
- [x] Phase 3 (<30%): faster shield rotation + exposed core taking 1.5× damage.
- [x] 05:00 timer, JIP damage scaling `1 / (1 + 0.6 * (N - 1))`.
- [x] 60s Spectral Limbo penalty at `(3.6, 15, 3.2)` with visible countdown and redeploy.
- [x] Victory: multi-step cascade explosion + fireworks + `[ PLAY AGAIN ]` reset screen.
- [x] Defeat screen with `[ PLAY AGAIN ]`.
- [x] Debug UI panel (F4): tweak turret heat rate, boss HP, mortar warning delay, timer speed.
- [x] Blender-processed GLB assets: boss sphere, energy shield, modular turret, orbital ring deck.
- [x] Scene thumbnail and GitHub sync.
- [x] Deterministic host election + synchronized shield rotation with local interpolation.
- [x] Per-player active turret/heat mirrored through `sphere198x::PlayerState`; turret status beacons reflect local and remote activity.
- [x] Shared match state syncs phase, start time, and match id for reconnect / late join.
- [x] Squad HUD shows player names, limbo countdown, active turret, and heat.
- [x] Host-authoritative boss damage and shield-break validation via monotonic player request counters.
- [x] Audio balancing pass: per-cue volumes, cooldowns, concurrency cap, and reset cleanup.
- [x] Centralized network intervals plus deterministic identity/host resolution from `PlayerIdentityData`.
- [x] Host migration aligns to the last shield angle before authority takeover.
- [x] Two-client playtest checklist documented in `docs/PLAYTEST.md`.
- [x] Typed MessageBus event protocol with seq/sender metadata, dedupe and rate limiting.
- [x] Remote turret switch/fire, boss hit, phase change, hazard and audio events.
- [x] Round-state sync snapshots and network debug counters in the HUD.
- [x] Looping 8-bit battle music track.
- [x] `bossAttackIntervalScale` now affects mortar, laser and drone attack intervals.
- [x] Mortar telegraph and damage radii are aligned; laser damage checks both X and Z.
- [x] Node colliders cleaned up and unused 11.6 MB model set removed from deployment input.

- [x] Custom in-scene preloader using the reference preview image.
- [x] Rigged turret pipeline from `ref/white_mesh` with base, yaw and pitch GLBs.
- [x] All eight relay slots now use the same rigged turret model.
- [x] Procedural recoil tween plus short emissive shot beam.
- [x] Pure gameplay modules with Node unit tests (`npm test`).

## Backlog / Not implemented yet
- [ ] Multiplayer playtest with 2 real clients + NPC bot.
- [ ] Validate host migration and match-state adoption under real latency.
- [ ] Full server-side run validation / anti-cheat backend.
- [ ] Deploy to World / Genesis City after playtest.

## Project structure
```
src/
  index.ts                 main composition
  config.ts                layout, turret definitions, tuning
  networkConfig.ts         shared network intervals, event throttles and validation limits
  arenaBuilder.ts          re-export of the GLB arena builder
  entities/
    orbitalArena.ts        deck, boss, shield, turrets, limbo balcony
    bossSphere.ts          boss HP, phases, shield rotation
    turret.ts              turret manager, heat, overheat
  systems/
    turretSystem.ts        click/E, firing, heat
    bossAI.ts              mortars, laser sweep, drone waves
    combatAuthority.ts     host-side boss damage / shield-break validation
    roundStateSync.ts      periodic round snapshot and late-join correction
    playerSync.ts          per-player limbo, turret and combat request sync
    gameLoop.ts            timer, victory/defeat, reset
    limbo.ts               limbo penalty and redeploy
  core/
    vfx.ts                 projectiles, bursts, explosions, fireworks
    audio.ts               audio manager, cue cooldowns and cleanup
    events.ts              local emitters and typed MessageBus event contracts
    networkBus.ts          MessageBus wrapper: seq, dedupe, throttling, stats
  state/
    session.ts             session phase, player HP, JIP scaling
  gameplay/
    bossHealth.ts          pure boss damage and defeat rules
    matchLifecycle.ts      pure match transition guards
    turretRuntime.ts       pure turret heat/state runtime
  ui/
    hud.tsx                HUD, boss/heat bars, debug panel, victory/defeat
    preloader.tsx          startup preloader using the scene preview
```

## Blender asset pipeline
```bash
# Boss sphere, shield arc and legacy turret processing
blender --background --python _process_assets.py

# Rigged turret parts from ref/white_mesh
blender --background --python rig_turret_emp.py

# Orbital ring deck with tower, consoles and railings
blender --background --python _build_ring_deck.py
```
