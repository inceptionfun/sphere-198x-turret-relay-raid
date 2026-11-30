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
import { NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { spawnBurst, spawnProjectile } from '../core/vfx'
import { coopBossBalancer } from '../coopBossBalancer'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { droneSystem } from './droneSystem'
import { playerSync } from './playerSync'

function weaponColor(kind: string): Color4 {
  switch (kind) {
    case 'emp':
      return Color4.create(0, 0.9, 1, 1)
    case 'plasma':
      return Color4.create(1, 0.45, 0.05, 1)
    case 'kinetic':
      return Color4.create(1, 0.9, 0, 1)
    case 'flak':
      return Color4.create(0, 1, 0.25, 1)
    case 'railgun':
      return Color4.create(0.75, 0.25, 1, 1)
    default:
      return Color4.White()
  }
}

class TurretSystem {
  private nextInteractAt = 0
  private nextFireAt = 0
  private pointerBound = false
  private networkBound = false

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

  bindNetworkEvents(): void {
    if (this.networkBound) return
    this.networkBound = true

    networkBus.on(NetworkEvent.TURRET_SWITCH, (event) => {
      const origin = Vector3.create(event.x, event.y, event.z)
      spawnBurst(origin, weaponColor(event.weaponType), 8, 0.8)
    })

    networkBus.on(NetworkEvent.TURRET_FIRE, (event) => {
      const origin = Vector3.create(event.x, event.y, event.z)
      spawnProjectile(origin, SceneLayout.bossPosition, weaponColor(event.weaponType), 220)
      audio.play('turret_fire', { position: origin, volume: 1, cooldown: 0.06 })
    })

    networkBus.on(NetworkEvent.BOSS_HIT, (event) => {
      const position = Vector3.create(event.x, event.y, event.z)
      if (event.target === 'shield') {
        const cue = event.weaponType === 'emp' ? 'shield_break' : 'shield_hit'
        spawnBurst(position, Color4.create(0.1, 0.85, 1, 1), 12, 1.0)
        audio.play(cue, { position, volume: 1, cooldown: 0.08 })
      } else {
        spawnBurst(position, Color4.create(1, 0.45, 0.05, 1), 10, 1.0)
        audio.play('hull_hit', { position, volume: 1, cooldown: 0.08 })
      }
    })
  }

  activateTurret(index: number): void {
    if (index < 0 || index >= turretManager.turrets.length) return
    turretManager.activeIndex = index
    const turret = turretManager.active
    playerSync.setLocalTurretState(index, turret.heat, turret.overheated)
    networkBus.emit(NetworkEvent.TURRET_SWITCH, {
      turretId: turret.def.id,
      weaponType: turret.def.kind,
      x: turret.def.position.x,
      y: turret.def.position.y,
      z: turret.def.position.z
    })

    const cooldown = this.cooldownFor(turret.def.kind)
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
    networkBus.emit(NetworkEvent.TURRET_FIRE, {
      turretId: turret.def.id,
      weaponType: turret.def.kind,
      x: origin.x,
      y: origin.y,
      z: origin.z
    })

    const angleDeg = (Math.atan2(origin.x - target.x, origin.z - target.z) * 180) / Math.PI
    const shieldUp = bossSphere.isShieldUp(angleDeg)

    if (turret.def.kind === 'emp') {
      if (shieldUp) {
        bossSphere.requestShieldBreak()
        networkBus.emit(NetworkEvent.BOSS_HIT, {
          target: 'shield',
          amount: 0,
          weaponType: turret.def.kind,
          x: target.x,
          y: target.y,
          z: target.z
        })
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
      networkBus.emit(NetworkEvent.BOSS_HIT, {
        target: 'shield',
        amount: 0,
        weaponType: turret.def.kind,
        x: target.x,
        y: target.y,
        z: target.z
      })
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
    networkBus.emit(NetworkEvent.BOSS_HIT, {
      target: 'hull',
      amount: damage,
      weaponType: turret.def.kind,
      x: target.x,
      y: target.y,
      z: target.z
    })
    bossSphere.requestDamage(damage)
    audio.playCue('hull_hit', origin)
  }
}

export const turretSystem = new TurretSystem()