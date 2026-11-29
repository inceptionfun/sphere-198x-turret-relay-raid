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

## In Progress
- [ ] Multiplayer playtest with 2 real clients + NPC bot
- [ ] Sync shield rotation angle across clients
- [ ] Sync turret active/heat state for visual consistency

## Next
- [ ] Server-authoritative validation for competitive runs
- [ ] Remote player-specific HUD (who is in limbo, who is firing)
- [ ] Reconnect / late-join handling for boss phase and shield state
- [ ] Final audio balancing pass
- [ ] Deploy to World / Genesis City after playtest

## Known Limitations
- Shield rotation is still computed locally on each client; it converges visually only if clients tick at similar times.
- Remote turret heat/active selection is not synced.
- Boss HP sync is CRDT peer-to-peer; simultaneous damage writes can race but converge.
- Limbo timestamp sync assumes reasonably synchronized client clocks.