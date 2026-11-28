import { engine, InputAction, inputSystem, PointerEventType, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../core/audio'
import { spawnProjectile } from '../core/vfx'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'

class TurretSystem {
  private nextInteractAt = 0
  private nextFireAt = 0

  update(dt: number): void {
    if (session.phase !== 'running') return

    this.handleInteraction()
    this.handleFiring(dt)
  }

  private handleInteraction(): void {
    const now = Date.now()
    const pressed = inputSystem.getInputCommand(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN) !== null
    if (!pressed || now < this.nextInteractAt) return
    this.nextInteractAt = now + 500

    const player = Transform.get(engine.PlayerEntity)
    const idx = turretManager.findNearest(player.position)
    if (Vector3.distanceSquared(player.position, turretManager.turrets[idx].def.position) <= 16) {
      turretManager.activeIndex = idx
      audio.playCue('periscope_toggle', turretManager.turrets[idx].def.position)
    }
  }

  private handleFiring(dt: number): void {
    const now = Date.now()
    const turret = turretManager.active
    if (turret.overheated || now < this.nextFireAt) return

    const cooldown = turret.def.kind === 'kinetic' ? 0.18 : turret.def.kind === 'railgun' ? 2.0 : 0.55
    this.nextFireAt = now + cooldown * 1000
    turretManager.addHeat(dt * 60)

    const origin = turret.def.position
    const target = SceneLayout.bossPosition
    spawnProjectile(origin, target, Color4.fromHexString(turret.def.color), 220)
    audio.playCue('cannon_fire', origin)

    const angleDeg = (Math.atan2(target.x - origin.x, target.z - origin.z) * 180) / Math.PI
    const shieldUp = bossSphere.isShieldUp(angleDeg)

    if (turret.def.kind === 'emp') {
      if (shieldUp) bossSphere.breakShield()
      return
    }

    if (shieldUp) return

    if (turret.def.kind === 'flak') {
      bossSphere.droneCount = Math.max(0, bossSphere.droneCount - 3)
      return
    }

    let damage = 0
    switch (turret.def.kind) {
      case 'plasma': damage = 90; break
      case 'kinetic': damage = 32; break
      case 'railgun': damage = 120 * tuning.railCritMultiplier; break
      default: damage = 45; break
    }

    damage *= session.damageScale
    bossSphere.takeDamage(damage)
  }
}

export const turretSystem = new TurretSystem()


