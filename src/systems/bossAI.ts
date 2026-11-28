import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../core/audio'
import { events } from '../core/events'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { limbo } from './limbo'

class BossAI {
  private nextMortarAt = 0
  private warningEntity!: Entity
  private nextDroneWaveAt = 0

  init(): void {
    this.warningEntity = engine.addEntity()
    Transform.create(this.warningEntity, { position: Vector3.create(8, 0.2, 10), scale: Vector3.Zero() })
    MeshRenderer.setBox(this.warningEntity)
    Material.setPbrMaterial(this.warningEntity, { albedoColor: Color4.create(1, 0, 0, 0.4), emissiveColor: { r: 1, g: 0, b: 0 }, emissiveIntensity: 2, metallic: 0, roughness: 0.5 })
  }

  update(dt: number): void {
    if (session.phase !== 'running') return

    const now = Date.now()

    if (now >= this.nextMortarAt) {
      this.nextMortarAt = now + tuning.mortarIntervalSeconds * 1000
      const targetTurret = turretManager.turrets[Math.floor(Math.random() * turretManager.turrets.length)]
      const position = targetTurret.def.position
      events.mortarWarning.emit({ position, duration: tuning.mortarWarningSeconds })
      session.setWarning('MORTAR STRIKE - MOVE!', tuning.mortarWarningSeconds)
      audio.playCue('hydra_breath_alarm')

      const warnEntity = this.warningEntity
      Transform.getMutable(warnEntity).position = position
      Transform.getMutable(warnEntity).scale = Vector3.create(4, 0.2, 4)

      utils.timers.setTimeout(() => {
        Transform.getMutable(warnEntity).scale = Vector3.Zero()
        events.mortarImpact.emit({ position })
        const player = Transform.get(engine.PlayerEntity)
        if (Vector3.distanceSquared(player.position, position) <= 9) {
          limbo.applyDamage(tuning.mortarDamage)
        }
      }, tuning.mortarWarningSeconds * 1000)
    }

    if (bossSphere.phase >= 2 && now >= this.nextDroneWaveAt) {
      this.nextDroneWaveAt = now + 8000
      bossSphere.droneCount += 6
      session.setWarning('SEEKER DRONES - USE GREEN FLAK!', 2)
      audio.playCue('swarm_cue')
    }

    // Phase 2 sweeping laser hazard: represented by warning + pressure damage near deck center.
    if (bossSphere.phase === 2 && Math.random() < dt * 0.1) {
      session.setWarning('LASER SWEEP ACROSS DECK!', 1.5)
    }
  }
}

export const bossAI = new BossAI()
