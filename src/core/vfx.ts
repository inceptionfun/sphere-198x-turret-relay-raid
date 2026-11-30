import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'

interface LaserBolt {
  entity: Entity
  position: Vector3
  direction: Vector3
  speed: number
  age: number
  life: number
  target: Vector3
  color: Color4
}

const bolts: LaserBolt[] = []

function makeEmissiveMaterial(color: Color4, intensity = 8): void {
  // no-op placeholder; material creation is done inline below
}

function spawnFlash(position: Vector3, color: Color4, scale = 0.8, lifeMs = 120): void {
  const entity = engine.addEntity()
  Transform.create(entity, { position, scale: Vector3.create(scale, scale, scale) })
  MeshRenderer.setSphere(entity)
  Material.setPbrMaterial(entity, {
    albedoColor: color,
    emissiveColor: { r: color.r, g: color.g, b: color.b },
    emissiveIntensity: 12,
    metallic: 0,
    roughness: 0.1
  })
  utils.timers.setTimeout(() => engine.removeEntity(entity), lifeMs)
}

function spawnSpark(position: Vector3, direction: Vector3, color: Color4, distance: number, lifeMs: number): void {
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: Vector3.add(position, Vector3.scale(direction, distance)),
    scale: Vector3.create(0.18, 0.18, 0.18)
  })
  MeshRenderer.setSphere(entity)
  Material.setPbrMaterial(entity, {
    albedoColor: color,
    emissiveColor: { r: color.r, g: color.g, b: color.b },
    emissiveIntensity: 10,
    metallic: 0,
    roughness: 0.1
  })
  utils.timers.setTimeout(() => engine.removeEntity(entity), lifeMs)
}

export function spawnBeam(origin: Vector3, target: Vector3, color: Color4, durationMs = 90): Entity {
  const distance = Math.max(0.01, Vector3.distance(origin, target))
  const midpoint = Vector3.scale(Vector3.add(origin, target), 0.5)
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: midpoint,
    scale: Vector3.create(0.075, 0.075, distance),
    rotation: Quaternion.fromLookAt(origin, target)
  })
  MeshRenderer.setBox(entity)
  Material.setPbrMaterial(entity, {
    albedoColor: color,
    emissiveColor: { r: color.r, g: color.g, b: color.b },
    emissiveIntensity: 14,
    metallic: 0,
    roughness: 0.05
  })
  utils.timers.setTimeout(() => engine.removeEntity(entity), durationMs)
  return entity
}
export function spawnProjectile(origin: Vector3, target: Vector3, color: Color4, durationMs = 220): Entity {
  const delta = Vector3.subtract(target, origin)
  const distance = Math.max(0.01, Vector3.distance(origin, target))
  const direction = Vector3.normalize(delta)
  const life = Math.max(0.05, durationMs / 1000)
  const speed = distance / life

  const entity = engine.addEntity()
  Transform.create(entity, {
    position: origin,
    scale: Vector3.create(0.38, 0.38, 2.4),
    rotation: Quaternion.fromLookAt(origin, target)
  })
  MeshRenderer.setBox(entity)
  Material.setPbrMaterial(entity, {
    albedoColor: color,
    emissiveColor: { r: color.r, g: color.g, b: color.b },
    emissiveIntensity: 10,
    metallic: 0,
    roughness: 0.08
  })

  bolts.push({ entity, position: origin, direction, speed, age: 0, life, target, color })
  spawnFlash(origin, color, 0.9, 110)
  return entity
}

export function updateVfx(dt: number): void {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const bolt = bolts[i]
    bolt.age += dt
    bolt.position = Vector3.add(bolt.position, Vector3.scale(bolt.direction, bolt.speed * dt))
    Transform.getMutable(bolt.entity).position = bolt.position

    if (bolt.age >= bolt.life || Vector3.distanceSquared(bolt.position, bolt.target) < 0.8) {
      spawnFlash(bolt.target, bolt.color, 1.3, 160)
      engine.removeEntity(bolt.entity)
      bolts.splice(i, 1)
    }
  }
}

export function spawnBurst(position: Vector3, color: Color4, count = 20, radius = 1.2): void {
  for (let i = 0; i < count; i++) {
    const dir = Vector3.normalize(
      Vector3.create(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
    )
    spawnSpark(position, dir, color, radius * (0.4 + Math.random()), 140 + Math.random() * 220)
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
  const colors = [Color4.create(0, 1, 1, 1), Color4.Green(), Color4.Yellow(), Color4.create(1, 0, 1, 1)]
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