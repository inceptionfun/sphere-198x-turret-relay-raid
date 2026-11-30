import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { events, NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { isScheduledCallbackCurrent } from '../gameplay/matchLifecycle'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { droneSystem } from './droneSystem'
import { limbo } from './limbo'

// Global boss pressure tuning: 0.9 means attacks happen 10% more often.
const BOSS_AGGRESSION_INTERVAL_SCALE = 0.9

class BossAI {
  private nextMortarAt = 0
  private warningEntity!: Entity
  private nextDroneWaveAt = 0
  private nextLaserAt = 0
  private laserEntity!: Entity
  private laserStartedAt = 0
  private laserActiveUntil = 0
  private nextLaserDamageAt = 0
  private pendingTimers: Array<ReturnType<typeof utils.timers.setTimeout>> = []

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

  cancelPendingAttacks(): void {
    this.clearPendingTimers()
    Transform.getMutable(this.warningEntity).scale = Vector3.Zero()
    Transform.getMutable(this.laserEntity).scale = Vector3.Zero()
  }

  private schedule(callback: () => void, delayMs: number): void {
    const generation = session.matchGeneration
    const timer = utils.timers.setTimeout(() => {
      this.pendingTimers = this.pendingTimers.filter((entry) => entry !== timer)
      if (!isScheduledCallbackCurrent(generation, session.matchGeneration, session.phase)) return
      callback()
    }, delayMs)
    this.pendingTimers.push(timer)
  }

  private clearPendingTimers(): void {
    for (const timer of this.pendingTimers) utils.timers.clearTimeout(timer)
    this.pendingTimers = []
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
    radius?: number
  }): void {
    const position = event.x !== undefined
      ? Vector3.create(event.x, event.y ?? 1.05, event.z ?? SceneLayout.platformCenter.z)
      : undefined

    session.setWarning(event.warning, event.duration)
    audio.play(event.cue, { position, volume: 1.05, cooldown: 0.5 })

    if (event.kind === 'mortar' && position) {
      const radius = event.radius ?? tuning.mortarSplashRadius
      const diameter = radius * 2
      const warnEntity = this.warningEntity
      Transform.getMutable(warnEntity).position = position
      Transform.getMutable(warnEntity).scale = Vector3.create(diameter, 0.2, diameter)
      this.schedule(() => {
        Transform.getMutable(warnEntity).scale = Vector3.Zero()
        events.mortarImpact.emit({ position })
        audio.play('mortar_impact', { position, cooldown: 0.25 })
        const player = Transform.get(engine.PlayerEntity)
        if (Vector3.distanceSquared(player.position, position) <= radius * radius) {
          limbo.applyDamage(event.damage ?? tuning.mortarDamage)
        }
      }, event.duration * 1000)
      return
    }

    if (event.kind === 'laser') {
      this.laserStartedAt = Date.now()
      this.laserActiveUntil = this.laserStartedAt + event.duration * 1000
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
    const attackScale = coopBossBalancer.getSnapshot().bossAttackIntervalScale
    this.nextMortarAt = now + tuning.mortarIntervalSeconds * 1000 * attackScale * BOSS_AGGRESSION_INTERVAL_SCALE

    // Prefer the player's current position so the boss actually threatens the
    // player. Fall back to the most active turret if the local player is not a
    // valid target (for example while in Limbo).
    const player = Transform.getOrNull(engine.PlayerEntity)
    const mostActive = turretManager.getMostActiveIndex()
    const fallback = turretManager.turrets[mostActive].def.position
    const target = player && !session.localPlayerDown
      ? Vector3.create(player.position.x, 1.05, player.position.z)
      : Vector3.create(fallback.x, 1.05, fallback.z)
    const position = target
    const diameter = tuning.mortarSplashRadius * 2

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
      damage: tuning.mortarDamage,
      radius: tuning.mortarSplashRadius
    })

    const warnEntity = this.warningEntity
    Transform.getMutable(warnEntity).position = position
    Transform.getMutable(warnEntity).scale = Vector3.create(diameter, 0.2, diameter)

    this.schedule(() => {
      Transform.getMutable(warnEntity).scale = Vector3.Zero()
      events.mortarImpact.emit({ position })
      audio.playCue('mortar_impact', position)
      const player = Transform.get(engine.PlayerEntity)
      if (Vector3.distanceSquared(player.position, position) <= tuning.mortarSplashRadius * tuning.mortarSplashRadius) {
        limbo.applyDamage(tuning.mortarDamage)
      }
    }, tuning.mortarWarningSeconds * 1000)
  }
  private updateLaserSweep(now: number): void {
    if (session.isHost && bossSphere.phase >= 2 && now >= this.nextLaserAt) {
      const attackScale = coopBossBalancer.getSnapshot().bossAttackIntervalScale
      this.laserStartedAt = now
      this.laserActiveUntil = now + tuning.laserSweepDurationMs
      this.nextLaserAt = now + tuning.laserCooldownMs * attackScale * BOSS_AGGRESSION_INTERVAL_SCALE
      this.nextLaserDamageAt = 0
      session.setWarning('LASER SWEEP ACROSS DECK!', tuning.laserSweepDurationMs / 1000)
      audio.playCue('hazard_warning')
      networkBus.emit(NetworkEvent.HAZARD_ALERT, {
        kind: 'laser',
        cue: 'hazard_warning',
        warning: 'LASER SWEEP ACROSS DECK!',
        duration: tuning.laserSweepDurationMs / 1000
      })
    }

    const laserTransform = Transform.getMutable(this.laserEntity)
    if (now < this.laserActiveUntil) {
      const t = Math.min(1, Math.max(0, (now - this.laserStartedAt) / tuning.laserSweepDurationMs))
      const zStart = SceneLayout.platformCenter.z - tuning.laserSweepDistance / 2
      const z = zStart + t * tuning.laserSweepDistance
      laserTransform.position = Vector3.create(SceneLayout.platformCenter.x, 1.05, z)
      laserTransform.scale = Vector3.create(tuning.laserWidth, 0.4, tuning.laserThickness)

      const player = Transform.get(engine.PlayerEntity)
      const withinX = Math.abs(player.position.x - SceneLayout.platformCenter.x) <=
        tuning.laserWidth / 2 + tuning.laserDamagePadding
      const withinZ = Math.abs(player.position.z - z) <=
        tuning.laserThickness / 2 + tuning.laserDamagePadding
      if (withinX && withinZ && now >= this.nextLaserDamageAt) {
        this.nextLaserDamageAt = now + tuning.laserTickMs
        limbo.applyDamage(tuning.laserDamage)
      }
    } else {
      laserTransform.scale = Vector3.Zero()
    }
  }
  private updateDrones(now: number): void {
    if (!session.isHost || bossSphere.phase < 2 || now < this.nextDroneWaveAt) return
    const attackScale = coopBossBalancer.getSnapshot().bossAttackIntervalScale
    this.nextDroneWaveAt = now + tuning.droneWaveIntervalSeconds * 1000 * attackScale * BOSS_AGGRESSION_INTERVAL_SCALE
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