# SPHERE-198X Local Backlog

## Done
- [x] 2x2 parcel scene, 32x32 layout, RADIAL_SCALE = 2.0
- [x] Ring deck colliders + inner/outer barriers + well fall protection
- [x] Player HP bar + damage flash in HUD
- [x] Visible seeker drones + Flak entity destruction
- [x] Freesound SFX integration (9 cues), volume x2
- [x] Procedural/cel textures baked into orbital_ring_deck.glb, boss_sphere_core.glb, boss_shield_arc.glb
- [x] HUD moved to top-right, debug panel to top-left
- [x] Shared boss HP via synced component `sphere198x::BossState`
- [x] Shield EMP disable synced via `shieldDisabledUntil`
- [x] Per-player limbo state synced via `sphere198x::PlayerState`
- [x] NPC relay bot `RELAY-BOT (NPC)` for co-op testing
- [x] Coop JIP count uses real player entities + NPC bot + synced limbo states
- [x] Deterministic host election leaves one client as the shield-angle writer
- [x] Shield angle synced in `BossState` at 10 Hz with smooth remote correction
- [x] Local active turret and heat mirrored per player in `PlayerState`
- [x] Turret status beacons show active/overheated state for local and remote players
- [x] Shared `sphere198x::MatchState` syncs phase, start time, and match id
- [x] Late join / reconnect adopts the running match instead of restarting the local timer
- [x] Squad HUD lists players, limbo countdown, active turret, and heat
- [x] Non-host restart attempts are rejected with a host-only warning
- [x] Host-authoritative boss damage and shield-break validation with per-player request counters
- [x] Audio balancing pass: per-cue volumes, cooldowns, concurrency cap, and reset cleanup
- [x] Centralized network intervals in `networkConfig.ts` for shield, turret, match adoption, and damage validation
- [x] Host identity resolved from `PlayerIdentityData` with deterministic host election
- [x] New-host shield alignment before authority takeover
- [x] Two-client playtest checklist in `docs/PLAYTEST.md`
- [x] Hard outer combat-zone boundary teleports the local player back to the ring during a running match
- [x] Typed MessageBus protocol: TURRET_SWITCH, TURRET_FIRE, BOSS_HIT, BOSS_PHASE_CHANGE, ROUND_STATE_SYNC, AUDIO_SFX, HAZARD_ALERT
- [x] MessageBus wrapper with seq/timestamp/senderId, self-echo filtering, dedupe and rate limits
- [x] Remote turret switch/fire and boss-hit VFX/SFX
- [x] Host-driven boss phase warnings and hazard alerts for remote clients
- [x] Round-state snapshot broadcast for late join/reconnect
- [x] Network debug counters in HUD
- [x] Generated 8-bit background battle loop with looped playback
- [x] `bossAttackIntervalScale` applied to mortar, laser and drone intervals
- [x] Mortar telegraph radius matches the 3 m damage radius
- [x] Laser damage now checks both X and Z within configurable width/thickness
- [x] Boss and shield sphere colliders removed; turret colliders use explicit box dimensions
- [x] Removed ~11.6 MB of unused GLB models
- [x] `.dclignore` excludes reference assets, raw models and unused textures
- [x] Official SDK 7 `.claude` skills copied from `hydra_198x`
- [x] Sprint 1: centralized `GAME_CONFIG` projection without breaking `tuning` consumers
- [x] Sprint 1: pure turret runtime state machine and per-turret heat model
- [x] Sprint 1: frame-rate-independent heat accumulation/cooling and overheat recovery
- [x] Sprint 1: single boss-defeat notification routed to `gameLoop`
- [x] Sprint 1: match generation invalidation for delayed mortar callbacks
- [x] Sprint 1: automated unit tests for heat, turret state, boss damage and match guards
- [x] Raid telemetry module and local MCP ingest hooks
- [x] Telemetry docs and local endpoint smoke test

- [x] Custom in-scene preloader using `images/scene-thumbnail.jpg`
- [x] Rigged turret pipeline from `ref/white_mesh` via `rig_turret_emp.py`
- [x] All eight relay slots use the same base/yaw/pitch turret rig
- [x] Procedural turret recoil via SDK tween plus short emissive beam VFX
- [x] Pure gameplay modules for boss HP, match lifecycle, and turret runtime
- [x] Node unit tests and `npm test` script (`20/20` passing)
## In Progress
- [ ] Two-client MessageBus playtest: switch/fire/hit/phase/hazard/late-join
- [ ] Validate host migration and late-join under real network latency
- [ ] Tune remote visual update rate and match-state adoption window

## Next
- [ ] Full server-side run validation / anti-cheat backend
- [ ] Deploy to World / Genesis City after playtest

## Known Limitations
- Boss HP and shield breaks are validated by the elected host, not by a remote server. A malicious host can still forge results.
- Limbo timestamp sync assumes reasonably synchronized client clocks.
- Turret heat is still simulated locally for gameplay; the synced value drives visual consistency, not shared authoritative turret mechanics.
- Match state is host-published; simultaneous first joins and host migration still need a real two-client playtest.
- Squad HUD and turret beacons are visual projections; gameplay heat remains client-local.