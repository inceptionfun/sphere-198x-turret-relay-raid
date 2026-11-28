import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'

export function spawnProjectile(origin: Vector3, target: Vector3, color: Color4, durationMs = 180): Entity {
  const delta = Vector3.subtract(target, origin)
  let distance = Vector3.distance(origin, target)
  if (distance < 0.01) distance = 0.01
  const mid = Vector3.add(origin, Vector3.scale(delta, 0.5))
  const entity = engine.addEntity()
  Transform.create(entity, { position: mid, scale: Vector3.create(0.12, 0.12, distance), rotation: Quaternion.fromLookAt(origin, target) })
  MeshRenderer.setBox(entity)
  Material.setPbrMaterial(entity, { albedoColor: color, emissiveColor: { r: color.r, g: color.g, b: color.b }, emissiveIntensity: 4, metallic: 0, roughness: 0.3 })
  utils.timers.setTimeout(() => engine.removeEntity(entity), durationMs)
  return entity
}

export function spawnBurst(position: Vector3, color: Color4, count = 20, radius = 1.2): void {
  // Particle bursts are intentionally light for the prototype.
  for (let i = 0; i < count; i++) {
    const dir = Vector3.normalize(Vector3.create(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5))
    spawnProjectile(position, Vector3.add(position, Vector3.scale(dir, radius)), color, 120 + Math.random() * 150)
  }
}
