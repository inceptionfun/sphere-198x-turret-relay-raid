import { EasingFunction, engine, Entity, Material, MeshRenderer, Transform, Tween } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { GAME_CONFIG, TurretDefs } from '../config'
import { networkSyncConfig } from '../networkConfig'
import { audio } from '../audioManager'
import { spawnBurst } from '../core/vfx'
import {
  activateTurretRuntime,
  canTurretFire,
  deactivateTurretRuntime,
  markTurretFired,
  setTurretFiringIntent,
  TurretHeatConfig,
  TurretRuntimeCore,
  TurretState,
  updateTurretRuntime
} from '../gameplay/turretRuntime'
import { playerSync } from '../systems/playerSync'
import { raidTelemetry } from '../telemetry/raidTelemetry'
import { ArenaRefs } from './orbitalArena'

export interface TurretRuntimeState extends TurretRuntimeCore {
  def: typeof TurretDefs[number]
  entity: Entity
  bodyEntity: Entity
  statusEntity: Entity
  recoilEntity: Entity
  recoilHome: Vector3
  recoilToken: number
  lastFiredAt: number
}

class TurretManager {
  turrets: TurretRuntimeState[] = []
  activeIndex = 0
  private visualSyncAt = 0
  private readonly heatConfig: TurretHeatConfig = {
    maxHeat: GAME_CONFIG.turret.maxHeat,
    heatRatePerSecond: GAME_CONFIG.turret.heatRatePerSecond,
    coolRatePerSecond: GAME_CONFIG.turret.coolRatePerSecond,
    overheatSeconds: GAME_CONFIG.turret.overheatSeconds
  }

  initFromArena(refs: ArenaRefs): void {
    this.turrets = refs.turrets.map((node, index) => {
      const def = TurretDefs[index]
      return {
        def,
        entity: node.root,
        bodyEntity: node.body,
        statusEntity: this.createStatusBeacon(def.position),
        recoilEntity: node.recoilEntity,
        recoilHome: node.recoilHome,
        recoilToken: 0,
        lastFiredAt: 0,
        state: TurretState.INACTIVE,
        heat: 0,
        overheated: false,
        overheatUntil: 0,
        isActive: false,
        isFiring: false,
        cooldownRemaining: 0
      }
    })
    this.activeIndex = 0
    this.updateVisuals()
  }

  get active(): TurretRuntimeState {
    return this.turrets[this.activeIndex]
  }

  activate(index: number): TurretRuntimeState | null {
    const next = this.turrets[index]
    if (!next) return null
    const current = this.turrets[this.activeIndex]
    if (current && current !== next) deactivateTurretRuntime(current)
    this.activeIndex = index
    activateTurretRuntime(next)
    return next
  }

  setFiringIntent(index: number, firing: boolean): void {
    const turret = this.turrets[index]
    if (!turret) return
    setTurretFiringIntent(turret, firing)
  }

  canFire(index: number): boolean {
    const turret = this.turrets[index]
    return !!turret && canTurretFire(turret)
  }

  markFired(index: number, cooldownSeconds: number): void {
    const turret = this.turrets[index]
    if (!turret) return
    turret.lastFiredAt = Date.now()
    markTurretFired(turret, cooldownSeconds)
  }

  getActiveHeatPercent(): number {
    if (this.turrets.length === 0) return 0
    return Math.min(100, this.active.heat)
  }

  findNearest(position: Vector3): number {
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < this.turrets.length; i++) {
      const d = Vector3.distanceSquared(position, this.turrets[i].def.position)
      if (d < bestDist) {
        bestDist = d
        best = i
      }
    }
    return best
  }

  getMostActiveIndex(): number {
    let best = this.activeIndex
    let bestHeat = this.turrets.length > 0 ? this.turrets[best].heat : -1
    for (let i = 0; i < this.turrets.length; i++) {
      if (this.turrets[i].heat > bestHeat) {
        bestHeat = this.turrets[i].heat
        best = i
      }
    }
    return best
  }

  triggerRecoil(index: number): void {
    const t = this.turrets[index]
    if (!t) return

    t.recoilToken += 1
    const token = t.recoilToken
    const home = t.recoilHome
    // Barrel points along local -X, so recoil travels toward local +X.
    const kickback = Vector3.create(home.x + 0.06, home.y, home.z)

    Tween.setMove(t.recoilEntity, home, kickback, 45, EasingFunction.EF_EASEOUTQUAD)
    utils.timers.setTimeout(() => {
      if (t.recoilToken !== token) return
      Tween.setMove(t.recoilEntity, kickback, home, 170, EasingFunction.EF_EASEOUTBACK)
    }, 55)
  }

  reset(): void {
    for (const t of this.turrets) {
      deactivateTurretRuntime(t)
      t.state = TurretState.INACTIVE
      t.heat = 0
      t.overheated = false
      t.overheatUntil = 0
      t.isFiring = false
      t.cooldownRemaining = 0
      t.lastFiredAt = 0
      t.recoilToken += 1
      Transform.getMutable(t.recoilEntity).position = t.recoilHome
    }
    this.activeIndex = 0
    playerSync.setLocalTurretState(-1, 0, false)
    this.updateVisuals()
  }

  update(dt: number): void {
    const now = Date.now()
    for (const turret of this.turrets) {
      const result = updateTurretRuntime(turret, dt, now, this.heatConfig)
      if (result.overheatedNow) {
        spawnBurst(turret.def.position, Color4.create(1, 0.5, 0.1, 1), 14, 1.2)
        audio.playCue('overheat_alarm', turret.def.position)
        audio.playCue('steam_vent', turret.def.position, 0.9)
        raidTelemetry.send('overheat_alarm', {
          turretId: turret.def.id,
          weaponType: turret.def.kind
        }, `overheat:${turret.def.id}`, 2000)
      }
    }

    this.syncLocalState()
    if (now - this.visualSyncAt >= networkSyncConfig.turretVisualIntervalMs) {
      this.visualSyncAt = now
      this.updateVisuals()
    }
  }

  private syncLocalState(): void {
    if (this.turrets.length === 0) return
    const active = this.active
    if (!active.isActive) {
      playerSync.setLocalTurretState(-1, active.heat, active.overheated)
      return
    }
    playerSync.setLocalTurretState(this.activeIndex, active.heat, active.overheated)
  }

  private createStatusBeacon(position: Vector3): Entity {
    const beacon = engine.addEntity()
    Transform.create(beacon, {
      position: Vector3.create(position.x, position.y + 2.8, position.z),
      scale: Vector3.create(0.16, 1.0, 0.16)
    })
    MeshRenderer.setBox(beacon)
    Material.setPbrMaterial(beacon, {
      albedoColor: Color4.create(0.08, 0.12, 0.15, 1),
      emissiveColor: Color4.create(0.02, 0.08, 0.1, 1),
      emissiveIntensity: 0.2,
      metallic: 0.2,
      roughness: 0.4
    })
    return beacon
  }

  private updateVisuals(): void {
    const remoteStates = playerSync.getTurretVisualStates()

    for (let index = 0; index < this.turrets.length; index++) {
      const turret = this.turrets[index]
      let heat = turret.heat
      let overheated = turret.overheated
      let active = turret.isActive

      for (const remote of remoteStates) {
        if (remote.activeTurretIndex !== index) continue
        active = true
        heat = Math.max(heat, remote.heat)
        overheated = overheated || remote.overheated
      }

      const heatRatio = Math.min(1, Math.max(0, heat / 100))
      const lit = active || overheated || heatRatio > 0.01
      const albedo = lit
        ? overheated
          ? Color4.create(1, 0.08, 0.02, 1)
          : Color4.create(0.2 + heatRatio * 0.8, Math.max(0.12, 0.9 - heatRatio * 0.75), 0.08, 1)
        : Color4.create(0.06, 0.1, 0.13, 1)
      const emissive = lit
        ? overheated
          ? Color4.create(1, 0.05, 0.01, 1)
          : Color4.create(0.9 * heatRatio + 0.1, Math.max(0.05, 0.6 - heatRatio * 0.5), 0.03, 1)
        : Color4.create(0.02, 0.06, 0.08, 1)

      const transform = Transform.getMutable(turret.statusEntity)
      transform.scale = Vector3.create(0.16, active ? 1.35 : 1.0, 0.16)

      Material.setPbrMaterial(turret.statusEntity, {
        albedoColor: albedo,
        emissiveColor: emissive,
        emissiveIntensity: lit ? (overheated ? 3.2 : 1.2 + heatRatio * 1.8) : 0.2,
        metallic: 0.2,
        roughness: lit ? 0.25 : 0.55
      })
    }
  }
}

export const turretManager = new TurretManager()