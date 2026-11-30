# SPHERE-198X Local Backlog

## MVP

- World: `elonmuskito713.dcl.eth`
- Jump link: https://decentraland.org/jump?realm=elonmuskito713.dcl.eth

## Done

### Core gameplay
- [x] 2x2 parcel scene, 32x32 layout, `RADIAL_SCALE = 2.0`
- [x] Orbital ring deck colliders, inner/outer barriers and fall protection
- [x] Player HP bar and damage flash in HUD
- [x] Visible seeker drones and Flak entity destruction
- [x] Boss Sphere, phases, rotating shield and core damage multiplier
- [x] Mortar, laser sweep and seeker drone attacks
- [x] Mortar telegraph radius aligned with the 3 m damage radius
- [x] Laser damage validated in both X and Z within configurable width/thickness
- [x] `bossAttackIntervalScale` applied to mortar, laser and drone intervals
- [x] Continuous invisible physics containment wall around the combat ring
- [x] Display console + pedestal colliders
- [x] First-person camera enabled by default
- [x] Hard outer combat-zone boundary teleports the local player back to the ring
- [x] Limbo cage walls + ceiling and bounds-correction fallback
- [x] 60 s Spectral Limbo penalty with visible countdown and redeploy
- [x] Victory/defeat result screens and match restart
- [x] Scene brightness increased by ~30%: sun `0.5 -> 0.65`, sky/fog colors `+30%`, fog density `0.0008 -> 0.0005`
- [x] Mission starts automatically on scene load; idle START MISSION gate removed
- [x] Custom in-scene preloader using `images/scene-thumbnail.jpg`

### Turrets
- [x] 8 colour-coded relay slots: EMP, Plasma, Kinetic, Flak and Railgun
- [x] Local active turret and heat mirrored per player in `sphere198x::PlayerState`
- [x] Turret status beacons reflect local and remote activity
- [x] Rigged base/yaw/pitch turret pipeline from `ref/white_mesh`
- [x] All eight relay slots use the rigged base/yaw/pitch turret model
- [x] Turret yaw corrected for the rig local -X barrel axis; current offset is 270 degrees
- [x] Recoil VFX travels along local +X while the barrel points local -X
- [x] Pure turret runtime state machine: inactive / ready / firing / cooling / overheated / disabled
- [x] Frame-rate-independent heat accumulation, passive cooling and overheat recovery
- [x] Per-turret heat and cooldown ownership; switching preserves other turret state
- [x] Turret and boss collider cleanup; explicit turret box collider dimensions
- [x] Per-weapon SFX: EMP, Plasma, Kinetic, Flak and Railgun
- [x] Freesound API pass replaced action cues with 16 CC0 realistic recordings
- [x] Steam vent and turret switch audio cues

### Co-op and networking
- [x] Shared boss HP via `sphere198x::BossState`
- [x] Shield EMP disable synced via `shieldDisabledUntil`
- [x] Per-player limbo state synced via `sphere198x::PlayerState`
- [x] NPC relay bot `RELAY-BOT (NPC)` for co-op testing
- [x] Co-op player count uses real human players minus Limbo players; NPC bot excluded from difficulty scaling
- [x] Dynamic boss max HP scaling with `H(N) = 1 + 0.6 * (N - 1)`; current HP percentage preserved on join/leave
- [x] Deterministic host election from `PlayerIdentityData`
- [x] Shield angle synced at 10 Hz with smooth remote correction
- [x] Shared `sphere198x::MatchState` for phase, start time and match id
- [x] Late join / reconnect adopts the running match
- [x] Host migration aligns to the last shield angle before takeover
- [x] Squad HUD: names, Limbo countdown, active turret and heat
- [x] Host-only restart and non-host warning
- [x] Host-authoritative boss damage and shield-break validation via monotonic request counters
- [x] Centralised network intervals in `networkConfig.ts`
- [x] Typed MessageBus protocol: `TURRET_SWITCH`, `TURRET_FIRE`, `BOSS_HIT`, `BOSS_PHASE_CHANGE`, `ROUND_STATE_SYNC`, `AUDIO_SFX`, `HAZARD_ALERT`
- [x] MessageBus wrapper with seq/timestamp/senderId, self-echo filtering, dedupe and rate limits
- [x] Remote turret switch/fire and boss-hit VFX/SFX
- [x] Host-driven boss phase warnings and hazard alerts for remote clients
- [x] Round-state snapshot broadcast for late join/reconnect
- [x] Network debug counters in HUD

### Sprint 1 stability
- [x] Centralised `GAME_CONFIG` with compatibility `tuning` projection
- [x] `getTurretCooldownSeconds()` and `getTurretDamage()` helpers
- [x] Single boss-defeat notification routed to `gameLoop`
- [x] Match generation invalidation for delayed mortar callbacks
- [x] Boss AI pending timers cleared on reset/end
- [x] Full local match reset for turrets, heat, AI, drones, Limbo, HUD and audio
- [x] Pure gameplay modules for boss HP, match lifecycle and turret runtime
- [x] Node unit tests and `npm test` script (`24/24` passing)
- [x] `npm run build` and SDK 7 type checker pass

### Audio and presentation
- [x] Audio cue balancing with per-cue volumes, cooldowns and concurrency cap
- [x] Per-weapon turret fire SFX, steam vent, turret switch and victory cues
- [x] Looping 8-bit battle music (`assets/audio/battle_8bit.mp3`)
- [x] Updated audio credits in `CREDITS.md`
- [x] Procedural recoil tween and short emissive shot beam

### Telemetry and validation
- [x] Raid telemetry module `src/telemetry/raidTelemetry.ts`
- [x] Local MCP ingest hooks for player, turret, boss, Limbo, round and sync-mismatch events
- [x] Telemetry docs in `docs/TELEMETRY.md`
- [x] Sprint 1 report in `docs/SPRINT1_REPORT.md`
- [x] Live MCP round 1: victory in `100.28 s`, phase 2/3, Limbo, `round_end`
- [x] Live MCP round 2: victory in `100.25 s`, phase 2/3, Limbo, `round_end`
- [x] MCP `/health` and `/ingest` smoke tests passed

### Repository and assets
- [x] Published to World `elonmuskito713.dcl.eth` (`bafkreig5ids6iyo4gk7jrkepow5hvcqlosk3fgfijbqwih37263ot4i5d4`)
- [x] Removed ~11.6 MB of unused GLB models
- [x] `.dclignore` excludes reference assets, raw models and unused textures
- [x] Official SDK 7 `.claude` skills copied from `hydra_198x`
- [x] Final co-op formulas and backlog documented in `README.md`
- [x] Two-client playtest checklist in `docs/PLAYTEST.md`
- [x] README Play MVP jump link added for `elonmuskito713.dcl.eth`
- [x] Scene thumbnail refreshed for Creator Hub / nav map
- [x] Local backlog synchronized with turret aim, Limbo cage, realistic audio and +30% lighting changes

### Turret rig, aim and collisions
- [x] All eight relay turrets use the shared base/yaw/pitch rig
- [x] Turret barrels are aimed at the boss using the rig local -X axis and a 270-degree yaw offset
- [x] Turret colliders resized for the rigged model (`2.0 x 1.8 x 1.5`)
- [x] Turret colliders use `CL_PHYSICS | CL_POINTER` and drive pointer interaction
- [x] Ring deck floor tiles explicitly use `CL_PHYSICS`
- [x] Looping 8-bit battle track starts with the running match, loops globally, and stops on victory/defeat

### Game over and match result
- [x] Synced `MatchState` result fields: outcome, reason, end time, boss HP and match stats
- [x] Dedicated full-screen `gameOver.tsx` overlay for victory and defeat
- [x] Result summary shows time left, boss HP, damage, turret relays, drone kills and Limbo trips
- [x] Host-only restart button with a waiting state for non-host clients
- [x] Host publishes the final result so late joiners and other clients see the same game over state

## In Progress
- [ ] Commit and push the latest README/thumbnail/backlog sync
- [ ] Manual Explorer test of turret activation, heat, overheat and restart
- [ ] Two-client MessageBus playtest: switch/fire/hit/phase/hazard/late-join
- [ ] Validate host migration and late-join under real network latency
- [ ] Verify `sync_mismatch` with a deliberately induced client desync
- [ ] Manually validate mid-mission player join and dynamic boss HP rescale
- [ ] Tune remote visual update rate and match-state adoption window

## Next  P0 validation
- [ ] Turret `E` activation and `turret_switch` telemetry in a real client
- [ ] `turret_fire_batch` telemetry for all five weapon types
- [ ] `overheat_alarm` telemetry and recovery validation
- [ ] Restart after victory and restart during an active mortar warning
- [ ] Restart while a turret is overheated and while player is in Limbo
- [ ] Explorer regression pass for arena, turrets, GLBs, VFX and audio

## Next  P1 co-op correctness
- [ ] Move turret heat gameplay from local simulation to a shared authoritative model
- [ ] Synchronise drone entities through `syncEntity`; current remote clients spawn approximate local waves from events
- [ ] Validate JIP damage formula with real 1/2/3/4-player runs
- [ ] Rebalance boss HP, damage and hazard intervals from telemetry
- [ ] Add automated ECS-level match reset integration test
- [ ] Validate no duplicate victory/defeat event delivery across clients

## Next  P2 release
- [ ] Full server-side run validation / anti-cheat backend
- [ ] Replace localhost telemetry ingest with a public HTTPS endpoint
- [ ] Mobile performance pass
- [ ] Add Explorer regression results to `docs/PLAYTEST.md`

## Known Limitations
- Boss HP and shield breaks are validated by the elected host, not a remote server; a malicious host can forge results.
- Turret heat gameplay is still client-local; synced heat drives visual consistency only.
- Drone positions are approximate on remote clients because they are spawned from hazard events rather than synced entities.
- Limbo timestamp sync assumes reasonably synchronized client clocks.
- Match state is host-published; simultaneous first joins and host migration still need a real two-client playtest.
- Telemetry token `dev-token` is not a secret and localhost ingest is development-only.
- `images/scene-thumbnail.png` is a large unused generated file and is intentionally left uncommitted.
- `bin/index.js` remains large and can be optimised in the release sprint.
