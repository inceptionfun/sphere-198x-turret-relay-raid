# Sprint 1  Core Stability Report

## Status
- FIX-017 Configuration foundation: implemented
- FIX-006 Turret activation and state machine: implemented
- FIX-001 Frame-rate-independent heat system: implemented
- FIX-005 Boss damage and single defeat notification: implemented
- FIX-004 Match reset lifecycle: core reset and stale-callback invalidation implemented
- FIX-018 Automated core tests: implemented for pure gameplay modules

## Implemented details
- `GAME_CONFIG` is the central gameplay configuration source; `tuning` is a compatibility projection.
- Turret states: `inactive`, `ready`, `firing`, `cooling`, `overheated`, `disabled`.
- Each turret owns its heat, firing intent, cooldown, overheat timer and activation state.
- Heat is integrated with `deltaSeconds`, not shot count; large deltas stay clamped to `0..100`.
- Overheat blocks firing for the configured recovery window and then restores the turret.
- Turret cooldowns and base damage are supplied by config helpers.
- Boss HP reduction uses a pure `applyBossDamage` helper and emits `bossHealthDepleted` once.
- `gameLoop` owns the victory transition and ignores repeated defeat notifications.
- Match generation invalidates delayed mortar callbacks after restart or match replacement.
- Reset clears turret state, heat, cooldowns, recoil tweens, boss AI timers and pending warnings.

## Validation
### Gate A  Build
- `npm run build`: PASS
- Type checker: PASS
- `npm test`: PASS, 20/20 tests

### Gate B  Gameplay in Explorer
Status: **PARTIAL PASS**

Live local scene run on 2026-11-30:
- scene preview server started on `http://127.0.0.1:8000`;
- Decentraland client connected and loaded the scene;
- local ingest/MCP server responded on `http://127.0.0.1:8080`;
- telemetry session recorded `round_start`;
- player entry and 5-second heartbeat events arrived;
- boss phase 2 fired at `bossHp = 3890.625`;
- player entered Limbo with reason `hp_depleted`;
- heartbeat confirmed the Limbo position `(3.63, 15.23, 3.21)`;
- boss phase 3 fired at `bossHp = 1798.125`;
- round finished with `result = victory`, `durationSec = 100.28`, `finalPhase = 3`;
- `round_end` was delivered to the ingest server.

Not exercised in this automated run:
- turret activation by real `E` input;
- `turret_switch`, `turret_fire_batch`, `overheat_alarm`;
- manual restart after victory;
- two-client synchronization and host migration.

### Gate C  Regression
Status: **PARTIAL PASS**

Verified:
- SDK 7 production build succeeds;
- preview server bundles and serves the scene;
- Decentraland client loads the scene;
- telemetry round lifecycle works;
- boss AI still advances phases and completes a victory;
- Limbo transition and telemetry reason work;
- local ingest endpoint is reachable and stores JSONL events.

Not verified visually in this pass:
- turret placement and GLB visuals;
- VFX/audio quality;
- arena boundaries and collision feel;
- HUD polish.

## Telemetry smoke-test summary

Two consecutive live runs were completed after scene restart.

### Run 1
```text
round_start         1
player_enter        1
player_heartbeat   28
boss_phase_change   2
limbo_teleport      1
round_end           1
```

Timeline:
- round start: 17:21:10
- boss phase 2: 17:21:57 (~47s), `bossHp = 3890.625`
- Limbo: 17:22:20 (~70s), reason `hp_depleted`
- boss phase 3: 17:22:34 (~84s), `bossHp = 1798.125`
- victory: 17:22:50, `durationSec = 100.28`, `finalPhase = 3`

### Run 2
Fresh DCL client restart, telemetry log reset:

```text
round_start         1
player_enter        1
player_heartbeat   26
boss_phase_change   2
limbo_teleport      1
round_end           1
```

Timeline:
- round start: 17:31:58
- boss phase 2: 17:32:44 (~46s), `bossHp = 3890.625`
- Limbo: 17:33:08 (~70s), reason `hp_depleted`
- boss phase 3: 17:33:22 (~84s), `bossHp = 1758.75`
- victory: 17:33:38, `durationSec = 100.25`, `finalPhase = 3`

The repeat confirms consistent automatic round progression, boss phase changes, Limbo transition and victory delivery to the local MCP ingest.

## Remaining Sprint 1 risks
- Turret activation, heat, overheat and restart require a manual Explorer playtest with real input.
- Two-client and full Explorer regression playtests are still required.
- Reset should be validated against active VFX timers in a live scene.
- JIP balance behavior has not been measured with real players.
- Full match reset integration test with ECS entities is not automated yet.