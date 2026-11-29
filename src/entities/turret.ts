import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { TurretDefs, tuning } from '../config'
import { networkSyncConfig } from '../networkConfig'
import { audio } from '../audioManager'
import { spawnBurst } from '../core/vfx'
import { playerSync } from '../systems/playerSync'
import { ArenaRefs } from './orbitalArena'

export interface TurretState {
  def: typeof TurretDefs[number]
  entity: Entity
  bodyEntity: Entity
  statusEntity: Entity
  heat: number
  overheated: boolean
  overheatUntil: number
  lastFiredAt: number
}

class TurretManager {
  turrets: TurretState[] = []
  activeIndex = 0
  private visualSyncAt = 0

  initFromArena(refs: ArenaRefs): void {
    this.turrets = refs.turrets.map((node, index) => {
      const def = TurretDefs[index]
      return {
        def,
        entity: node.root,
        bodyEntity: node.body,
        statusEntity: this.createStatusBeacon(def.position),
        heat: 0,
        overheated: false,
        overheatUntil: 0,
        lastFiredAt: 0
      }
    })
    this.activeIndex = 0
    this.updateVisuals()
  }

  get active(): TurretState {
    return this.turrets[this.activeIndex]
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

  reset(): void {
    for (const t of this.turrets) {
      t.heat = 0
      t.overheated = false
      t.overheatUntil = 0
      t.lastFiredAt = 0
    }
    playerSync.setLocalTurretState(-1, 0, false)
    this.updateVisuals()
  }

  update(dt: number): void {
    const now = Date.now()
    for (const t of this.turrets) {
      if (t.overheated && now >= t.overheatUntil) {
        t.overheated = false
        t.heat = 0
        t.lastFiredAt = now
      } else if (!t.overheated && now - t.lastFiredAt > 400) {
        t.heat = Math.max(0, t.heat - tuning.turretCoolRatePerSec * dt)
      }
    }

    this.syncLocalState()
    if (now - this.visualSyncAt >= networkSyncConfig.turretVisualIntervalMs) {
      this.visualSyncAt = now
      this.updateVisuals()
    }
  }

  addHeat(seconds: number): void {
    const t = this.active
    if (t.overheated) return
    t.lastFiredAt = Date.now()
    t.heat = Math.min(100, t.heat + tuning.turretHeatRatePerSec * seconds)
    if (t.heat >= 100) {
      t.overheated = true
      t.overheatUntil = Date.now() + tuning.turretOverheatVentSeconds * 1000
      spawnBurst(t.def.position, Color4.create(1, 0.5, 0.1, 1), 14, 1.2)
      audio.playCue('overheat_alarm', t.def.position)
    }
    this.syncLocalState()
  }

  private syncLocalState(): void {
    if (this.turrets.length === 0) return
    const active = this.active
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
      let active = index === this.activeIndex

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