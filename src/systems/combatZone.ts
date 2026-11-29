import { movePlayerTo } from '~system/RestrictedActions'
import { engine, Transform } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { BOSS_POSITION, COMBAT_ZONE, PLATFORM_CENTER } from '../config'
import { session } from '../state/session'

/**
 * Hard outer boundary around the combat ring. This is the final safety net on
 * top of the physical railings: during a running match the local avatar is
 * teleported back to the deck if it leaves the arena footprint.
 *
 * The central void is intentionally not clamped here: falling into it is still
 * handled by the Limbo penalty in `limbo.ts`.
 */
class CombatZone {
  private nextCorrectionAt = 0

  update(): void {
    if (session.phase !== 'running' || session.localPlayerDown) return

    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return

    const position = player.position
    const dx = position.x - PLATFORM_CENTER.x
    const dz = position.z - PLATFORM_CENTER.z
    const radius = Math.hypot(dx, dz)

    const outsideRing = radius > COMBAT_ZONE.outerRadius
    const outsideParcels =
      position.x < 0.35 || position.x > 31.65 || position.z < 0.35 || position.z > 31.65
    if (!outsideRing && !outsideParcels) return

    const now = Date.now()
    if (now < this.nextCorrectionAt) return
    this.nextCorrectionAt = now + COMBAT_ZONE.correctionCooldownMs

    const angle = Math.atan2(dx, dz)
    const target = Vector3.create(
      PLATFORM_CENTER.x + Math.sin(angle) * COMBAT_ZONE.safeOuterRadius,
      COMBAT_ZONE.teleportY,
      PLATFORM_CENTER.z + Math.cos(angle) * COMBAT_ZONE.safeOuterRadius
    )

    session.setWarning('RETURN TO THE COMBAT ZONE', 1.2)
    void movePlayerTo({
      newRelativePosition: target,
      cameraTarget: BOSS_POSITION,
      duration: 0.15
    })
  }
}

export const combatZone = new CombatZone()