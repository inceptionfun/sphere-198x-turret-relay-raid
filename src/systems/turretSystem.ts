import {
  engine,
  InputAction,
  inputSystem,
  PointerEventType,
  pointerEventsSystem,
  Transform
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning, TurretKind } from '../config'
import { audio } from '../audioManager'
import { spawnProjectile } from '../core/vfx'
import { coopBossBalancer } from '../coopBossBalancer'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { droneSystem } from './droneSystem'
import { playerSync } from './playerSync'

class TurretSystem {
  private nextInteractAt = 0
  private nextFireAt = 0
  private pointerBound = false

  bindPointerEvents(): void {
    if (this.pointerBound) return
    for (const turret of turretManager.turrets) {
      pointerEventsSystem.onPointerDown(
        {
          entity: turret.bodyEntity,
          opts: {
            button: InputAction.IA_POINTER,
            hoverText: `FIRE ${turret.def.id}`,
            maxDistance: 16
          }
        },
        () => this.activateTurret(turretManager.turrets.indexOf(turret))
      )
    }
    this.pointerBound = true
  }

  activateTurret(index: number): void {
    if (index < 0 || index >= turretManager.turrets.length) return
    turretManager.activeIndex = index
    playerSync.setLocalTurretState(index, turretManager.active.heat, turretManager.active.overheated)
    const cooldown = this.cooldownFor(turretManager.active.def.kind)
    this.nextFireAt = Date.now() + cooldown * 1000
    this.nextInteractAt = Date.now() + 300
    this.fireActiveTurret()
  }

  update(dt: number): void {
    if (session.phase !== 'running') return

    this.handleInteraction()
    this.handleFiring()
  }

  private handleInteraction(): void {
    const now = Date.now()
    if (now < this.nextInteractAt) return

    const pressed = inputSystem.getInputCommand(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN) !== null
    if (!pressed) return

    const player = Transform.get(engine.PlayerEntity)
    const idx = turretManager.findNearest(player.position)
    if (Vector3.distanceSquared(player.position, turretManager.turrets[idx].def.position) <= 16) {
      this.activateTurret(idx)
    }
  }

  private handleFiring(): void {
    const now = Date.now()
    const turret = turretManager.active
    if (turret.overheated || now < this.nextFireAt) return

    const player = Transform.get(engine.PlayerEntity)
    if (Vector3.distanceSquared(player.position, turret.def.position) > 16) return

    const cooldown = this.cooldownFor(turret.def.kind)
    this.nextFireAt = now + cooldown * 1000
    turretManager.addHeat(cooldown)
    this.fireActiveTurret()
  }

  private cooldownFor(kind: TurretKind): number {
    return kind === 'kinetic' ? 0.18 : kind === 'railgun' ? 2.0 : 0.55
  }

  private fireActiveTurret(): void {
    const turret = turretManager.active
    if (turret.overheated) return

    const origin = turret.def.position
    const target = SceneLayout.bossPosition
    spawnProjectile(origin, target, Color4.fromHexString(turret.def.color), 220)
    audio.playCue('turret_fire', origin)

    const angleDeg = (Math.atan2(origin.x - target.x, origin.z - target.z) * 180) / Math.PI
    const shieldUp = bossSphere.isShieldUp(angleDeg)

      if (turret.def.kind === 'emp') {
        if (shieldUp) {
          bossSphere.requestShieldBreak()
          audio.playCue('shield_break', origin)
        }
        return
      }

      if (turret.def.kind === 'flak') {
        droneSystem.destroyNearest(3)
        bossSphere.droneCount = droneSystem.getActiveCount()
        return
      }

      if (shieldUp) {
        audio.playCue('shield_hit', origin)
        return
      }

    let damage = 0
    switch (turret.def.kind) {
      case 'plasma':
        damage = 90
        break
      case 'kinetic':
        damage = 32
        break
      case 'railgun':
        damage = 120 * tuning.railCritMultiplier
        break
      default:
        damage = 45
        break
    }

    damage *= coopBossBalancer.getDamageMultiplier()
    bossSphere.requestDamage(damage)
    audio.playCue('hull_hit', origin)
  }
}

export const turretSystem = new TurretSystem()