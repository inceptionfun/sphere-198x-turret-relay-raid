import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'

export function spawnProjectile(origin: Vector3, target: Vector3, color: Color4, durationMs = 180): Entity {
  const delta = Vector3.subtract(target, origin)
  let distance = Vector3.distance(origin, target)
  if (distance < 0.01) distance = 0.01
  const mid = Vector3.add(origin, Vector3.scale(delta, 0.5))
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: mid,
    scale: Vector3.create(0.12, 0.12, distance),
    rotation: Quaternion.fromLookAt(origin, target)
  })
  MeshRenderer.setBox(entity)
  Material.setPbrMaterial(entity, {
    albedoColor: color,
    emissiveColor: { r: color.r, g: color.g, b: color.b },
    emissiveIntensity: 4,
    metallic: 0,
    roughness: 0.3
  })
  utils.timers.setTimeout(() => engine.removeEntity(entity), durationMs)
  return entity
}

export function spawnBurst(position: Vector3, color: Color4, count = 20, radius = 1.2): void {
  for (let i = 0; i < count; i++) {
    const dir = Vector3.normalize(
      Vector3.create(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
    )
    spawnProjectile(position, Vector3.add(position, Vector3.scale(dir, radius)), color, 120 + Math.random() * 150)
  }
}

export function spawnCascadeExplosions(position: Vector3): void {
  const colors = [Color4.Yellow(), Color4.Red(), Color4.create(1, 0.6, 0, 1)]
  for (let step = 0; step < 6; step++) {
    utils.timers.setTimeout(() => {
      spawnBurst(position, colors[step % colors.length], 24, 2 + step * 0.6)
      spawnBurst(
        Vector3.create(position.x + (Math.random() - 0.5) * 4, position.y, position.z + (Math.random() - 0.5) * 4),
        Color4.Red(),
        16,
        1.6
      )
    }, step * 220)
  }
}

export function spawnFireworks(position: Vector3): void {
  const colors = [Color4.create(0, 1, 1, 1), Color4.Green(), Color4.Yellow(), Color4.Magenta()]
  for (let i = 0; i < 5; i++) {
    utils.timers.setTimeout(() => {
      const burstPos = Vector3.create(
        position.x + (Math.random() - 0.5) * 10,
        position.y + 6 + Math.random() * 5,
        position.z + (Math.random() - 0.5) * 10
      )
      spawnBurst(burstPos, colors[i % colors.length], 26, 2.2)
    }, 600 + i * 350)
  }
}