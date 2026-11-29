import { Entity } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { TurretDefs, tuning } from '../config'
import { audio } from '../audioManager'
import { spawnBurst } from '../core/vfx'
import { ArenaRefs } from './orbitalArena'

export interface TurretState {
  def: typeof TurretDefs[number]
  entity: Entity
  bodyEntity: Entity
  heat: number
  overheated: boolean
  overheatUntil: number
  lastFiredAt: number
}

class TurretManager {
  turrets: TurretState[] = []
  activeIndex = 0

  initFromArena(refs: ArenaRefs): void {
    this.turrets = refs.turrets.map((node, index) => {
      const def = TurretDefs[index]
      return {
        def,
        entity: node.root,
        bodyEntity: node.body,
        heat: 0,
        overheated: false,
        overheatUntil: 0,
        lastFiredAt: 0
      }
    })
    this.activeIndex = 0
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
  }
}

export const turretManager = new TurretManager()