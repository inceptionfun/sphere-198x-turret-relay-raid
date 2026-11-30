import {
  engine,
  InputAction,
  inputSystem,
  PointerEventType,
  pointerEventsSystem,
  Transform
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { getTurretCooldownSeconds, getTurretDamage, SceneLayout } from '../config'
import { audio } from '../audioManager'
import { NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { spawnBeam, spawnProjectile } from '../core/vfx'
import { coopBossBalancer } from '../coopBossBalancer'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { droneSystem } from './droneSystem'
import { playerSync } from './playerSync'
import { raidTelemetry } from '../telemetry/raidTelemetry'
import { matchStats } from '../state/matchStats'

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

  unbindPointerEvents(): void {
    if (!this.pointerBound) return
    for (const turret of turretManager.turrets) {
      pointerEventsSystem.removeOnPointerDown(turret.bodyEntity)
    }
    this.pointerBound = false
  }

  private isLocalPlayerInLimbo(): boolean {
    return session.localPlayerDown
  }

  bindNetworkEvents(): void {
    if (this.networkBound) return
    this.networkBound = true

    networkBus.on(NetworkEvent.TURRET_SWITCH, (event) => {
      const origin = Vector3.create(event.x, event.y, event.z)
      matchStats.onTurretSwitch()
      spawnBeam(Vector3.create(origin.x, origin.y + 1.5, origin.z), SceneLayout.bossPosition, weaponColor(event.weaponType), 90)
      audio.play('turret_switch', { position: origin, cooldown: 0.12 })
    })

    networkBus.on(NetworkEvent.TURRET_FIRE, (event) => {
      const origin = Vector3.create(event.x, event.y, event.z)
      spawnProjectile(origin, SceneLayout.bossPosition, weaponColor(event.weaponType), 220)
      spawnBeam(Vector3.create(origin.x, origin.y + 1.5, origin.z), SceneLayout.bossPosition, weaponColor(event.weaponType), 90)
      const index = turretManager.turrets.findIndex((t) => t.def.id === event.turretId)
      if (index >= 0) turretManager.triggerRecoil(index)
      audio.playTurretShot(event.weaponType, origin, 1)
    })

    networkBus.on(NetworkEvent.BOSS_HIT, (event) => {
      const position = Vector3.create(event.x, event.y, event.z)
      if (event.target === 'shield') {
        const cue = event.weaponType === 'emp' ? 'shield_break' : 'shield_hit'
        spawnProjectile(position, position, Color4.create(0.1, 0.85, 1, 1), 60)
        audio.play(cue, { position, volume: 1, cooldown: 0.08 })
      } else {
        spawnProjectile(position, position, Color4.create(1, 0.45, 0.05, 1), 60)
        audio.play('hull_hit', { position, volume: 1, cooldown: 0.08 })
      }
    })
  }

  activateTurret(index: number): void {
    if (session.phase !== 'running' || this.isLocalPlayerInLimbo()) return
    if (index < 0 || index >= turretManager.turrets.length) return

    const turret = turretManager.activate(index)
    if (!turret) return

    playerSync.setLocalTurretState(index, turret.heat, turret.overheated)
    matchStats.onTurretSwitch()
    audio.play('turret_switch', { position: turret.def.position, cooldown: 0.12 })
    networkBus.emit(NetworkEvent.TURRET_SWITCH, {
      turretId: turret.def.id,
      weaponType: turret.def.kind,
      x: turret.def.position.x,
      y: turret.def.position.y,
      z: turret.def.position.z
    })
    raidTelemetry.send('turret_switch', {
      turretId: turret.def.id,
      weaponType: turret.def.kind
    }, `turret_switch:${turret.def.id}`, 150)

    this.nextInteractAt = Date.now() + 300
    this.tryFire()
  }

  reset(): void {
    this.nextInteractAt = 0
    turretManager.setFiringIntent(turretManager.activeIndex, false)
  }

  update(dt: number): void {
    if (session.phase !== 'running') {
      turretManager.setFiringIntent(turretManager.activeIndex, false)
      this.unbindPointerEvents()
      return
    }

    // A player in Limbo must not be able to interact with turrets at all.
    // Removing pointer events also hides the hover prompt and prevents the
    // cursor from switching to the interaction state.
    if (this.isLocalPlayerInLimbo()) {
      turretManager.setFiringIntent(turretManager.activeIndex, false)
      this.unbindPointerEvents()
      return
    }

    if (!this.pointerBound) this.bindPointerEvents()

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
    const index = turretManager.activeIndex
    const turret = turretManager.active
    if (!turret) return

    const player = Transform.get(engine.PlayerEntity)
    const inRange = Vector3.distanceSquared(player.position, turret.def.position) <= 16
    turretManager.setFiringIntent(index, inRange)
    if (!inRange || !turretManager.canFire(index)) return

    this.tryFire()
  }

  private tryFire(): void {
    const index = turretManager.activeIndex
    const turret = turretManager.active
    if (!turret || !turretManager.canFire(index)) return

    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return
    if (Vector3.distanceSquared(player.position, turret.def.position) > 16) return

    turretManager.markFired(index, getTurretCooldownSeconds(turret.def.kind))
    this.fireActiveTurret()
  }

  private reportBossHit(target: 'shield' | 'hull', damage: number, weaponType: string): void {
    const snapshot = bossSphere.getSnapshot()
    raidTelemetry.send(
      'boss_hit',
      {
        target,
        damage,
        remainingHp: snapshot.hp,
        remainingShield: snapshot.shieldHp,
        weaponType
      },
      `boss_hit:${target}`,
      350
    )
  }
  private fireActiveTurret(): void {
    const turret = turretManager.active
    if (!turret) return

    const origin = turret.def.position
    const target = SceneLayout.bossPosition
    spawnProjectile(origin, target, Color4.fromHexString(turret.def.color), 220)
    spawnBeam(Vector3.create(origin.x, origin.y + 1.5, origin.z), target, Color4.fromHexString(turret.def.color), 90)
    turretManager.triggerRecoil(turretManager.activeIndex)
    audio.playTurretShot(turret.def.kind, origin)
    networkBus.emit(NetworkEvent.TURRET_FIRE, {
      turretId: turret.def.id,
      weaponType: turret.def.kind,
      x: origin.x,
      y: origin.y,
      z: origin.z
    })
    raidTelemetry.recordTurretShot(turret.def.id, turret.def.kind)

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
        this.reportBossHit('shield', 0, turret.def.kind)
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
      this.reportBossHit('shield', 0, turret.def.kind)
      return
    }

    const damage = getTurretDamage(turret.def.kind) * coopBossBalancer.getDamageMultiplier()
    networkBus.emit(NetworkEvent.BOSS_HIT, {
      target: 'hull',
      amount: damage,
      weaponType: turret.def.kind,
      x: target.x,
      y: target.y,
      z: target.z
    })
    bossSphere.requestDamage(damage)
    this.reportBossHit('hull', damage, turret.def.kind)
    audio.playCue('hull_hit', origin)
  }
}

export const turretSystem = new TurretSystem()