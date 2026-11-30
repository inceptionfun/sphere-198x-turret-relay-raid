import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { events, NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { droneSystem } from './droneSystem'
import { limbo } from './limbo'

class BossAI {
  private nextMortarAt = 0
  private warningEntity!: Entity
  private nextDroneWaveAt = 0
  private nextLaserAt = 0
  private laserEntity!: Entity
  private laserStartedAt = 0
  private laserActiveUntil = 0
  private nextLaserDamageAt = 0

  init(): void {
    this.warningEntity = engine.addEntity()
    Transform.create(this.warningEntity, {
      position: Vector3.create(SceneLayout.platformCenter.x, 1.05, SceneLayout.platformCenter.z),
      scale: Vector3.Zero()
    })
    MeshRenderer.setCylinder(this.warningEntity)
    Material.setPbrMaterial(this.warningEntity, {
      albedoColor: Color4.create(1, 0, 0, 0.45),
      emissiveColor: { r: 1, g: 0, b: 0 },
      emissiveIntensity: 2,
      metallic: 0,
      roughness: 0.5
    })

    this.laserEntity = engine.addEntity()
    Transform.create(this.laserEntity, {
      position: Vector3.create(SceneLayout.platformCenter.x, 1.05, SceneLayout.platformCenter.z),
      scale: Vector3.Zero()
    })
    MeshRenderer.setBox(this.laserEntity)
    Material.setPbrMaterial(this.laserEntity, {
      albedoColor: Color4.create(1, 0, 0, 0.55),
      emissiveColor: { r: 1, g: 0, b: 0 },
      emissiveIntensity: 3,
      metallic: 0,
      roughness: 0.5
    })
  }

  bindNetworkEvents(): void {
    networkBus.on(NetworkEvent.HAZARD_ALERT, (event) => {
      if (session.isHost) return
      this.handleRemoteHazard(event)
    })
  }
  reset(): void {
    this.nextMortarAt = 0
    this.nextDroneWaveAt = 0
    this.nextLaserAt = 0
    this.laserStartedAt = 0
    this.laserActiveUntil = 0
    this.nextLaserDamageAt = 0
    const warnTransform = Transform.getMutable(this.warningEntity)
    warnTransform.scale = Vector3.Zero()
    const laserTransform = Transform.getMutable(this.laserEntity)
    laserTransform.scale = Vector3.Zero()
  }

  update(dt: number): void {
    if (session.phase !== 'running' || bossSphere.hp <= 0) return

    const now = Date.now()
    this.updateMortar(now)
    this.updateLaserSweep(now)
    this.updateDrones(now)
  }

  private handleRemoteHazard(event: {
    kind: 'mortar' | 'laser' | 'drones'
    cue: string
    warning: string
    duration: number
    x?: number
    y?: number
    z?: number
    damage?: number
  }): void {
    const position = event.x !== undefined
      ? Vector3.create(event.x, event.y ?? 1.05, event.z ?? SceneLayout.platformCenter.z)
      : undefined

    session.setWarning(event.warning, event.duration)
    audio.play(event.cue, { position, volume: 1.05, cooldown: 0.5 })

    if (event.kind === 'mortar' && position) {
      const warnEntity = this.warningEntity
      Transform.getMutable(warnEntity).position = position
      Transform.getMutable(warnEntity).scale = Vector3.create(4, 0.2, 4)
      utils.timers.setTimeout(() => {
        Transform.getMutable(warnEntity).scale = Vector3.Zero()
        events.mortarImpact.emit({ position })
        audio.play('mortar_impact', { position, cooldown: 0.25 })
        const player = Transform.get(engine.PlayerEntity)
        if (Vector3.distanceSquared(player.position, position) <= 9) {
          limbo.applyDamage(event.damage ?? tuning.mortarDamage)
        }
      }, event.duration * 1000)
      return
    }

    if (event.kind === 'laser') {
      this.laserStartedAt = Date.now()
      this.laserActiveUntil = this.laserStartedAt + 2000
      this.nextLaserDamageAt = 0
      return
    }

    if (event.kind === 'drones') {
      droneSystem.spawnWave(6)
      bossSphere.droneCount = droneSystem.getActiveCount()
    }
  }
  private updateMortar(now: number): void {
    if (!session.isHost || now < this.nextMortarAt) return
    this.nextMortarAt = now + tuning.mortarIntervalSeconds * 1000

    const mostActive = turretManager.getMostActiveIndex()
    const target = turretManager.turrets[mostActive].def.position
    const position = Vector3.create(target.x, 1.05, target.z)

    events.mortarWarning.emit({ position, duration: tuning.mortarWarningSeconds })
    session.setWarning('MORTAR STRIKE - MOVE!', tuning.mortarWarningSeconds)
    audio.playCue('hazard_warning')
    networkBus.emit(NetworkEvent.HAZARD_ALERT, {
      kind: 'mortar',
      cue: 'hazard_warning',
      warning: 'MORTAR STRIKE - MOVE!',
      duration: tuning.mortarWarningSeconds,
      x: position.x,
      y: position.y,
      z: position.z,
      damage: tuning.mortarDamage
    })

    const warnEntity = this.warningEntity
    Transform.getMutable(warnEntity).position = position
    Transform.getMutable(warnEntity).scale = Vector3.create(4, 0.2, 4)

    utils.timers.setTimeout(() => {
      Transform.getMutable(warnEntity).scale = Vector3.Zero()
      events.mortarImpact.emit({ position })
      audio.playCue('mortar_impact', position)
      const player = Transform.get(engine.PlayerEntity)
      if (Vector3.distanceSquared(player.position, position) <= 9) {
        limbo.applyDamage(tuning.mortarDamage)
      }
    }, tuning.mortarWarningSeconds * 1000)
  }

  private updateLaserSweep(now: number): void {
    if (session.isHost && bossSphere.phase >= 2 && now >= this.nextLaserAt) {
      this.laserStartedAt = now
      this.laserActiveUntil = now + 2000
      this.nextLaserAt = now + 8000
      this.nextLaserDamageAt = 0
      session.setWarning('LASER SWEEP ACROSS DECK!', 2)
      audio.playCue('hazard_warning')
      networkBus.emit(NetworkEvent.HAZARD_ALERT, {
        kind: 'laser',
        cue: 'hazard_warning',
        warning: 'LASER SWEEP ACROSS DECK!',
        duration: 2
      })
    }

    const laserTransform = Transform.getMutable(this.laserEntity)
    if (now < this.laserActiveUntil) {
      const t = Math.min(1, Math.max(0, (now - this.laserStartedAt) / 2000))
      const zStart = SceneLayout.platformCenter.z - 11
      const z = zStart + t * 22
      laserTransform.position = Vector3.create(SceneLayout.platformCenter.x, 1.05, z)
      laserTransform.scale = Vector3.create(15, 0.4, 0.6)

      const player = Transform.get(engine.PlayerEntity)
      if (Math.abs(player.position.z - z) < 2.5 && now >= this.nextLaserDamageAt) {
        this.nextLaserDamageAt = now + 500
        limbo.applyDamage(tuning.laserDamage)
      }
    } else {
      laserTransform.scale = Vector3.Zero()
    }
  }

  private updateDrones(now: number): void {
    if (!session.isHost || bossSphere.phase < 2 || now < this.nextDroneWaveAt) return
    this.nextDroneWaveAt = now + tuning.droneWaveIntervalSeconds * 1000
    droneSystem.spawnWave(6)
    bossSphere.droneCount = droneSystem.getActiveCount()
    session.setWarning('SEEKER DRONES - USE GREEN FLAK!', 2)
    audio.playCue('hazard_warning')
    networkBus.emit(NetworkEvent.HAZARD_ALERT, {
      kind: 'drones',
      cue: 'hazard_warning',
      warning: 'SEEKER DRONES - USE GREEN FLAK!',
      duration: 2
    })
  }
}

export const bossAI = new BossAI()