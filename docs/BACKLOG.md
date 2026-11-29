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

## In Progress
- [ ] Multiplayer playtest with 2 real clients + NPC bot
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