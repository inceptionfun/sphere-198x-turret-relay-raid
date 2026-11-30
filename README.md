# SPHERE-198X: TURRET RELAY RAID

GAME OVER 2026 Game Jam - Decentraland SDK 7 co-op boss raid.

Five-minute turret relay raid against the Core Leviathan: sprint between eight colour-coded turrets, manage heat, break the rotating Aegis Arc with EMP, burn the hull with Plasma, clear drones with Flak, and finish with the Railgun.

## Play MVP

Decentraland World: [elonmuskito713.dcl.eth](https://decentraland.org/jump?realm=elonmuskito713.dcl.eth)

Direct jump link:

```text
https://decentraland.org/jump?realm=elonmuskito713.dcl.eth
```

![SPHERE-198X concept turnaround](assets/reference/turnaround_d7653b6c.webp)

![SPHERE-198X in-world preview](images/scene-thumbnail.jpg)

## Layout

- Parcels: 2x2 (32 m x 32 m)
- Arena center: `(16, 2, 16)`
- Ring deck: inner R = `9.2 m`, outer R = `15.6 m`, `RADIAL_SCALE = 2.0`
- Boss Sphere: `(16, 7.6, 16)`
- Limbo balcony: `(3.6, 15, 3.2)`
- Turrets: 8 relay slots on R = `11.6 m`

## Controls

- Mission starts automatically when the scene loads; there is no idle lobby gate
- Default camera is first person
- `E` - interact with nearest turret / switch turret
- Active turrets fire automatically at the boss
- `F4` - debug panel
- Top-right `[ ] NPC BOT OPTIONAL` - click to enable/disable the relay drone

## Build and test

```bash
npm install
npm run build
npm test
```

- `npm run build` - SDK 7 production build plus type checker.
- `npm test`  pure gameplay unit tests via Node's built-in test runner.

## Co-op mode

### Authority model

- Continuous replicated state uses `syncEntity`:
  - `sphere198x::BossState` - HP, shield disable, shield angle;
  - `sphere198x::PlayerState` - limbo, active turret, heat, combat request counters;
  - `sphere198x::MatchState` - match phase, start time, match id.
- Discrete gameplay events use the typed `MessageBus` wrapper in `src/core/networkBus.ts`.
- Host election is deterministic: the lowest synced player identity becomes the authority.
- Boss HP and shield breaks are applied by the host from monotonic per-player request counters.
- Clients keep local prediction and visual feedback; the host validates shared combat state.
- Late join / reconnect adopts the active `MatchState`; a new match id invalidates old delayed callbacks.
- Host-only restart is enforced in the game loop.

### Co-op scaling formulas

Let:

```text
N = active players on deck
  = human players - players currently in Limbo
  = max(1, calculated value)

The optional NPC relay drone is a local test helper and is **not** included in N for difficulty scaling.
```

**Turret damage multiplier** (applied to turret damage):

```text
D(N) = 1 / (1 + 0.6 * (N - 1))
```

| N | D(N) |
|---:|---:|
| 1 | 1.000 |
| 2 | 0.625 |
| 3 | 0.455 |
| 4 | 0.357 |

**Boss attack interval scale** (applied to mortar, laser and drone intervals):

```text
A(N) = max(0.72, 1 - 0.08 * (N - 1))
```

| N | A(N) |
|---:|---:|
| 1 | 1.00 |
| 2 | 0.92 |
| 3 | 0.84 |
| 4 | 0.76 |

**Effective boss HP scale** (applied dynamically to boss max HP; current HP percentage is preserved when the active player count changes):

```text
H(N) = 1 + 0.6 * (N - 1)
```

### Optional NPC relay drone

The NPC drone is disabled by default.

To activate it, click the small checkbox in the top-right HUD:

```text
[ ] NPC BOT  OPTIONAL   -> disabled
[x] NPC BOT  OPTIONAL   -> enabled
```

When enabled:

- a `RELAY-DRONE (NPC)` appears at the first relay slot;
- it moves to the next turret every `6 s`;
- it fires every `0.6 s`;
- each shot deals `45` base damage, scaled by the current co-op damage multiplier `D(N)`;
- it plays the turret shot projectile and SFX;
- it is counted in the `coopBossBalancer` only as a visual/gameplay helper, not in the difficulty player count.

When disabled:

- the drone is hidden;
- it stops moving and firing;
- it is ignored by co-op testing logic.

The toggle is local to the client, so it can be used as a solo test helper without changing other players' difficulty.

### Match result and game over

When the match ends, the host writes the final result into the synced `sphere198x::MatchState`:

- `result`: victory or defeat;
- `resultReason`: `boss_defeated`, `timeout`, etc.;
- `endedAt`;
- remaining time;
- boss HP and max HP;
- match statistics:
  - damage dealt;
  - turret relay activations;
  - drones destroyed;
  - Limbo trips.

All clients and late joiners read the same result. The dedicated `gameOver.tsx` screen shows:

- `MISSION ACCOMPLISHED` or `MISSION FAILED`;
- the reason;
- time remaining;
- boss HP;
- damage dealt;
- turret relays;
- drone kills;
- Limbo trips.

Only the host can press `[ PLAY AGAIN ]`. Other clients see `[ WAITING FOR HOST ]`.
### Core combat values

- Boss base HP: `6000`; scaled HP uses `H(N)` from the formula above
- Boss phases: phase 2 at `65%`, phase 3 at `30%`
- Turret heat: max `100`, heat rate `100 / 4.5` per second, cooling `18` per second
- Overheat recovery: `6 s`
- Turret cooldowns:
  - Kinetic: `0.18 s`
  - Railgun: `2.0 s`
  - Other turrets: `0.55 s`
- Turret base damage:
  - Plasma: `90`
  - Kinetic: `32`
  - Railgun: `120 x 2.5`
  - Default: `45`
- Mortar: interval `5 s`, warning `2.2 s`, damage `25`, splash radius `3 m`
- Laser: sweep duration `2 s`, cooldown `8 s`, visual width `15 m`, thickness `0.6 m`
- Limbo: `60 s`

## What is implemented

### Core gameplay

- [x] 2x2 orbital ring arena with railings, boundaries and combat-zone enforcement.
- [x] Eight relay turrets with EMP, Plasma, Kinetic, Flak and Railgun roles.
- [x] Rigged turret base/yaw/pitch assets, local recoil tween and emissive shot beam.
- [x] Turret runtime state machine: inactive / ready / firing / cooling / overheated / disabled.
- [x] Frame-rate-independent heat accumulation, passive cooling and overheat recovery.
- [x] Per-turret heat and cooldown ownership; switching does not reset other turrets.
- [x] Boss phases, rotating curved shield, shield break and core damage multiplier.
- [x] Mortar, equatorial laser sweep and seeker drone waves.
- [x] Centralised `GAME_CONFIG` with compatibility `tuning` projection.
- [x] Single boss-defeat notification routed through the match lifecycle.
- [x] Match reset with turret, heat, AI timer, drone, limbo, HUD and audio cleanup.
- [x] Match generation invalidation for stale delayed attacks.

### Co-op and networking

- [x] Deterministic host election from `PlayerIdentityData`.
- [x] Host-authoritative boss damage and shield-break validation.
- [x] Synchronised shield angle at 10 Hz with smooth remote correction.
- [x] Synchronised match phase, start time and match id.
- [x] Late join / reconnect state adoption.
- [x] Host migration alignment for the shield angle.
- [x] Squad HUD with player names, Limbo countdown, active turret and heat.
- [x] Optional NPC relay drone toggle in the top-right HUD (disabled by default).
- [x] Host-synced game over screen with match summary statistics and host-only restart.
- [x] Host-only restart and stale callback invalidation.
- [x] Typed MessageBus events: `TURRET_SWITCH`, `TURRET_FIRE`, `BOSS_HIT`, `BOSS_PHASE_CHANGE`, `ROUND_STATE_SYNC`, `AUDIO_SFX`, `HAZARD_ALERT`.
- [x] MessageBus seq/sender metadata, self-echo filtering, dedupe and rate limits.
- [x] Remote turret fire/switch VFX, boss-hit effects, phase and hazard warnings.
- [x] Periodic round-state snapshots for late join/reconnect.
- [x] Network debug counters in the HUD.

### Presentation and tooling

- [x] Audio cue balancing, cooldowns, concurrency cap and reset cleanup.
- [x] Looping 8-bit battle music.
- [x] Startup preloader with scene preview.
- [x] Pure gameplay modules and 24 automated unit tests.
- [x] Raid telemetry and local MCP ingest hooks.
- [x] Telemetry events for players, turrets, boss, Limbo and round lifecycle.
- [x] `docs/TELEMETRY.md`, `docs/PLAYTEST.md`, `docs/SPRINT1_REPORT.md`.

## Telemetry and MCP validation

Local ingest configuration is in `src/networkConfig.ts`:

```ts
export const TELEMETRY_CONFIG = {
  enabled: true,
  endpoint: 'http://localhost:8080/ingest',
  token: 'dev-token',
  sceneId: 'sphere-198x-turret-relay-raid',
  heartbeatIntervalMs: 5000,
  defaultThrottleMs: 450
} as const
```

Start the local MCP/ingest server:

```powershell
cd "R:\Progect DEV\DCL\dcl-local-mcp"
npm start
```

Events are written to:

```text
R:\Progect DEV\DCL\dcl-local-mcp\data\events.jsonl
```

Implemented telemetry events:

- `player_enter`
- `player_leave`
- `player_heartbeat`
- `turret_switch`
- `turret_fire_batch`
- `boss_hit`
- `boss_phase_change`
- `shield_break`
- `overheat_alarm`
- `limbo_teleport`
- `round_start`
- `round_end`
- `sync_mismatch`

### Live scene test results

Two consecutive single-client + NPC bot runs were completed after scene restart.

Run 1:

```text
round_start         1
player_enter        1
player_heartbeat   28
boss_phase_change   2
limbo_teleport      1
round_end           1
```

- Boss phase 2 at ~47 s, `bossHp = 3890.625`
- Limbo at ~70 s, reason `hp_depleted`
- Boss phase 3 at ~84 s, `bossHp = 1798.125`
- Victory at `100.28 s`, final phase `3`

Run 2 (fresh client and reset event log):

```text
round_start         1
player_enter        1
player_heartbeat   26
boss_phase_change   2
limbo_teleport      1
round_end           1
```

- Boss phase 2 at ~46 s, `bossHp = 3890.625`
- Limbo at ~70 s, reason `hp_depleted`
- Boss phase 3 at ~84 s, `bossHp = 1758.75`
- Victory at `100.25 s`, final phase `3`

Confirmed:

- MCP `/health` responds;
- `/ingest` accepts and stores JSONL events;
- player entry and heartbeat work;
- round start/end, boss phase changes and Limbo telemetry work;
- automatic NPC bot combat reaches victory.

Not exercised in the automated run:

- manual turret activation with `E`;
- `turret_switch`, `turret_fire_batch`, `overheat_alarm`;
- manual restart after victory;
- two-client synchronization and host migration.

## Backlog / planned

### P0 - next validation

- [ ] Manual Explorer test of turret activation, heat, overheat and restart.
- [ ] Two-client MessageBus playtest: switch/fire/hit/phase/hazard/late-join.
- [ ] Host migration and reconnect validation under real latency.
- [ ] Verify `sync_mismatch` behavior with deliberate desync.

### P1 - co-op correctness

- [ ] Move turret heat gameplay from local simulation to a shared authoritative model.
- [ ] Synchronise drone entities through `syncEntity`; current remote clients spawn approximate local waves from events.
- [ ] Add server-side run validation / anti-cheat backend.
- [ ] Validate JIP formulas with real 1/2/3/4-player runs.
- [ ] Rebalance boss HP, damage and hazard intervals from telemetry.

### P2 - release

- [ ] Final audio/VFX mix and mobile performance pass.
- [ ] Replace localhost telemetry with public HTTPS ingest.
- [ ] Deploy to World / Genesis City.
- [ ] Add Explorer regression test results to `docs/PLAYTEST.md`.

## Project structure

```text
src/
  index.ts                 main composition
  config.ts                GAME_CONFIG, arena layout and tuning projection
  networkConfig.ts         sync intervals, MessageBus limits and telemetry
  entities/
    orbitalArena.ts        deck, boss, shield, turrets, Limbo balcony
    bossSphere.ts          boss HP, phases, shield and defeat notification
    turret.ts              turret registry, heat runtime and status beacons
  gameplay/
    bossHealth.ts          pure boss damage and defeat rules
    matchLifecycle.ts      pure match transition and stale-callback guards
    turretRuntime.ts       pure turret state machine and heat math
    coopScaling.ts         co-op damage, HP and attack-tempo formulas
  systems/
    turretSystem.ts        activation, firing sequence and combat events
    bossAI.ts              mortar, laser, drones and remote hazard alerts
    combatAuthority.ts     host-side damage/shield validation
    roundStateSync.ts      round snapshots and late-join correction
    playerSync.ts          player, turret and combat request sync
    gameLoop.ts            match lifecycle, reset and result handling
    npcBotSystem.ts        optional relay drone helper
    limbo.ts               Limbo penalty and redeploy
    combatZone.ts          hard outer arena boundary
  core/
    events.ts              local emitters and typed MessageBus contracts
    networkBus.ts          MessageBus wrapper with seq, dedupe and stats
    vfx.ts                 projectiles, bursts, explosions and fireworks
  telemetry/
    raidTelemetry.ts       local MCP ingest and telemetry batching
  state/
    session.ts             phase, player HP, JIP scaling and match generation
    matchStats.ts          damage, relay, drone and Limbo statistics
  ui/
    hud.tsx                HUD, debug panel, squad list and NPC toggle
    gameOver.tsx           full-screen victory/defeat result screen
    preloader.tsx          startup preloader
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