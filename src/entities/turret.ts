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

  init(): void {
    TurretDefs.forEach((def) => {
      const entity = engine.addEntity()
      Transform.create(entity, { position: def.position, rotation: Quaternion.fromEulerDegrees(0, def.rotationDeg, 0), scale: Vector3.create(1.2, 1.0, 1.2) })
      MeshRenderer.setBox(entity)
      const color = Color4.fromHexString(def.color)
      Material.setPbrMaterial(entity, { albedoColor: color, emissiveColor: { r: color.r, g: color.g, b: color.b }, emissiveIntensity: 1.2, metallic: 0.6, roughness: 0.35 })
      this.turrets.push({ def, entity, heat: 0, overheated: false, overheatUntil: 0 })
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

