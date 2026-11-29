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

## 🧊 Backlog / Not implemented yet
- [ ] Multiplayer sync of boss HP and shared state (`syncEntity` / `MessageBus`).
- [ ] Visible 3D seeker drone swarm (currently gameplay counter: Flak reduces `droneCount`, uncleared drones deal impact damage).
- [ ] Real audio files in `assets/audio/` (currently `audio.playCue()` writes to console).
- [ ] Composite-first scene graph migration (`assets/scene/main.composite` + Creator Hub MCP workflow).
- [ ] In-world visual verification through Explorer MCP.
- [ ] Performance/optimization pass: triangle budget, texture resize, LOD, mobile parity.
- [ ] Deploy to Worlds / Genesis City.
- [ ] Playtesting and balance tuning (Scene Feedback surveys).

## Project structure
```
src/
  index.ts                 main composition
  config.ts                layout, turret definitions, tuning
  arenaBuilder.ts          re-export of the GLB arena builder
  entities/
    orbitalArena.ts        deck, boss, shield, turrets, limbo balcony
    bossSphere.ts          boss HP, phases, shield rotation
    turret.ts              turret manager, heat, overheat
  systems/
    turretSystem.ts        click/E, firing, heat
    bossAI.ts              mortars, laser sweep, drone waves
    gameLoop.ts            timer, victory/defeat, reset
    limbo.ts               limbo penalty and redeploy
  core/
    vfx.ts                 projectiles, bursts, explosions, fireworks
    audio.ts               audio cue stubs
    events.ts              event bus
  state/
    session.ts             session phase, player HP, JIP scaling
  ui/
    hud.tsx                HUD, boss/heat bars, debug panel, victory/defeat
```

## Blender asset pipeline
```bash
# Boss sphere, shield arc and turret (uses assets/models/raw/*.glb)
blender --background --python _process_assets.py

# Orbital ring deck with tower, consoles and railings
blender --background --python _build_ring_deck.py
```
