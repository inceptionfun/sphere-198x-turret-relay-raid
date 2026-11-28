import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { TurretDefs, TurretKind, tuning } from '../config'

export interface TurretState {
  def: typeof TurretDefs[0]
  entity: Entity
  heat: number
  overheated: boolean
  overheatUntil: number
}

class TurretManager {
  turrets: TurretState[] = []
  activeIndex: number = 0

  initFromArena(refs: import('../entities/orbitalArena').ArenaRefs): void {
    this.turrets = refs.turrets.map((node, index) => {
      const def = TurretDefs[index]
      return {
        def,
        entity: node.root,
        heat: 0,
        overheated: false,
        overheatUntil: 0
      }
    })
  }

  get active(): TurretState { return this.turrets[this.activeIndex] }
  getActiveHeatPercent(): number { return Math.min(100, (this.active.heat / 100) * 100) }

  findNearest(position: Vector3): number {
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < this.turrets.length; i++) {
      const d = Vector3.distanceSquared(position, this.turrets[i].def.position)
      if (d < bestDist) { bestDist = d; best = i }
    }
    return best
  }

  update(dt: number): void {
    const now = Date.now()
    for (const t of this.turrets) {
      if (t.overheated && now >= t.overheatUntil) {
        t.overheated = false
        t.heat = 0
      }
      const col = Color4.fromHexString(t.overheated ? '#ff2200' : t.def.color)
      Material.setPbrMaterial(t.entity, { albedoColor: col, emissiveColor: { r: col.r, g: col.g, b: col.b }, emissiveIntensity: t.overheated ? 0.4 : 1.2, metallic: 0.6, roughness: 0.35 })
    }
  }

  addHeat(dt: number): void {
    const t = this.active
    if (t.overheated) return
    t.heat = Math.min(100, t.heat + tuning.turretHeatRatePerSec * dt)
    if (t.heat >= 100) {
      t.overheated = true
      t.overheatUntil = Date.now() + tuning.turretOverheatVentSeconds * 1000
    }
  }
}

export const turretManager = new TurretManager()


