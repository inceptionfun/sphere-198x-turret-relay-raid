# SPHERE-198X Two-Client Playtest

## Goal
Validate host election, host migration, late join, shield rotation, turret visual
sync, combat authority, and match restart with two real clients plus the NPC bot.

## Setup
1. Start the scene locally or deploy to a test World.
2. Join with two different accounts in two separate browser sessions.
3. Keep the F4 debug panel open on both clients.
4. Confirm both clients show the same `HOST <suffix>`.

## Test Matrix

### 1. Initial host election
- Both clients must agree on the same host suffix.
- Exactly one client must show `SYNC: HOST`.
- The other must show `SYNC: CLIENT`.

### 2. Shield rotation
- Watch `SHIELD <angle>` in the debug panel.
- Both clients should report nearly the same angle.
- The shield must not visibly jump during normal rotation.
- Let the boss enter phase 2 and phase 3 and repeat.

### 3. Turret active / heat visual sync
- Client A activates and fires a turret.
- Client B should see the matching turret beacon become taller and change color.
- Overheat should turn the beacon red on both clients.
- Repeat with both players firing different turrets.

### 4. Squad HUD
- Both clients should list all players.
- Limbo countdown for the affected player should match on both clients.
- The local player should be marked with `>`.

### 5. Late join / reconnect
- Start a match and let the timer run for at least 30 seconds.
- Reload client B.
- Client B must adopt the current timer, boss HP, phase, and shield state.
- Client B must not create a second match or reset the boss.

### 6. Host migration
- Note the current host suffix.
- Close the host client.
- The remaining client must become `SYNC: HOST`.
- The shield should continue smoothly without a large angle jump.
- Boss HP and shield-disabled state must remain valid.
- Rejoin the old host and verify it becomes `SYNC: CLIENT`.

### 7. Restart permissions
- On victory/defeat, the host must be able to press `[ PLAY AGAIN ]`.
- A non-host must see `[ WAITING FOR HOST ]` and no local reset should occur.

### 8. MessageBus events
- Client A switches turret: Client B should see the switch burst and turret beacon update.
- Client A fires: Client B should see the tracer and hear `turret_fire.mp3`.
- Shield hit / hull hit should trigger the matching impact burst and SFX on both clients.
- Boss phase change should show the same warning text and play one `hazard_warning.mp3` on both clients.
- Host mortar/laser/drone alerts should appear on the remote client with matching HUD warning.
- Debug HUD should show increasing `TX`/`RX` counters; self-echo events must not increment `RX`.

### 9. Round-state snapshot
- Join mid-match: after at most ~1 second the client should receive `ROUND_STATE_SYNC`.
- `ROUND` counter in debug HUD should increase.
- Timer correction must not jump the match by more than ~1.5 seconds.

### 10. Combat authority
- Confirm boss HP only changes after the host applies combat requests.
- Fire from both clients and verify damage is not doubled.
- Break the shield from a non-host client and verify the host publishes the disable.
- Restart and confirm old damage requests are not re-applied.

## Pass Criteria
- No duplicate match start or timer reset on late join.
- No permanent divergence in boss HP or shield state.
- No visible shield snap larger than a few degrees during host migration.
- Remote turret beacons and squad HUD remain usable under normal latency.
- Only the host can restart a finished match.

## Known Constraints
- The elected host is still a player client, not a dedicated server.
- `PlayerState` timestamps assume reasonably synchronized client clocks.
- Turret gameplay heat remains client-local; synced values are for visual consistency.