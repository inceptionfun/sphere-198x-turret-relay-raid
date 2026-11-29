import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { events } from '../core/events'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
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
    if (session.phase !== 'running') return

    const now = Date.now()
    this.updateMortar(now)
    this.updateLaserSweep(now)
    this.updateDrones(now)
  }

  private updateMortar(now: number): void {
    if (now < this.nextMortarAt) return
    this.nextMortarAt = now + tuning.mortarIntervalSeconds * 1000

    const mostActive = turretManager.getMostActiveIndex()
    const target = turretManager.turrets[mostActive].def.position
    const position = Vector3.create(target.x, 1.05, target.z)

    events.mortarWarning.emit({ position, duration: tuning.mortarWarningSeconds })
    session.setWarning('MORTAR STRIKE - MOVE!', tuning.mortarWarningSeconds)
    audio.playCue('hydra_breath_alarm')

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
    if (bossSphere.phase >= 2 && now >= this.nextLaserAt) {
      this.laserStartedAt = now
      this.laserActiveUntil = now + 2000
      this.nextLaserAt = now + 8000
      this.nextLaserDamageAt = 0
      session.setWarning('LASER SWEEP ACROSS DECK!', 2)
      audio.playCue('hazard_warning')
    }

    const laserTransform = Transform.getMutable(this.laserEntity)
    if (now < this.laserActiveUntil) {
      const t = Math.min(1, Math.max(0, (now - this.laserStartedAt) / 2000))
      const z = 5 + t * 20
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
    if (bossSphere.phase < 2 || now < this.nextDroneWaveAt) return
    this.nextDroneWaveAt = now + tuning.droneWaveIntervalSeconds * 1000
    bossSphere.droneCount += 6
    session.setWarning('SEEKER DRONES - USE GREEN FLAK!', 2)
    audio.playCue('hazard_warning')

    utils.timers.setTimeout(() => {
      if (bossSphere.droneCount > 0) {
        limbo.applyDamage(8 * bossSphere.droneCount)
        session.setWarning('DRONES IMPACTED - CLEAR THEM WITH FLAK!', 1.5)
        bossSphere.droneCount = 0
      }
    }, 8000)
  }
}

export const bossAI = new BossAI()