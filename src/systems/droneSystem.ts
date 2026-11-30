import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { spawnBurst } from '../core/vfx'
import { limbo } from './limbo'
import { matchStats } from '../state/matchStats'

interface DroneState {
  entity: Entity
  angle: number
  radius: number
  height: number
  speed: number
  age: number
  maxAge: number
  nextAttackAt: number
}

class DroneSystem {
  private drones: DroneState[] = []

  spawnWave(count: number): void {
    const boss = SceneLayout.bossPosition
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5
      const radius = 4.5 + Math.random() * 5.5
      const height = 3.2 + Math.random() * 2.6
      const entity = engine.addEntity()
      Transform.create(entity, {
        position: Vector3.create(
          boss.x + Math.cos(angle) * radius,
          SceneLayout.platformCenter.y + height,
          boss.z + Math.sin(angle) * radius
        ),
        scale: Vector3.create(0.55, 0.55, 0.55)
      })
      MeshRenderer.setSphere(entity)
      Material.setPbrMaterial(entity, {
        albedoColor: Color4.create(1, 0.16, 0.08, 1),
        emissiveColor: Color4.create(1, 0.12, 0.05, 1),
        emissiveIntensity: 3.2,
        metallic: 0.2,
        roughness: 0.35
      })
      this.drones.push({
        entity,
        angle,
        radius,
        height,
        speed: 0.7 + Math.random() * 0.6,
        age: 0,
        maxAge: 8 + Math.random() * 4,
        nextAttackAt: 0
      })
    }
  }

  update(dt: number): void {
    const boss = SceneLayout.bossPosition
    const player = Transform.getOrNull(engine.PlayerEntity)

    for (let i = this.drones.length - 1; i >= 0; i--) {
      const drone = this.drones[i]
      drone.age += dt
      drone.angle += drone.speed * dt

      const pos = Vector3.create(
        boss.x + Math.cos(drone.angle) * drone.radius,
        SceneLayout.platformCenter.y + drone.height,
        boss.z + Math.sin(drone.angle) * drone.radius
      )
      Transform.getMutable(drone.entity).position = pos

      if (player) {
        const horizontalDistance = Math.hypot(
          player.position.x - pos.x,
          player.position.z - pos.z
        )
        if (horizontalDistance < 3.5 && Date.now() >= drone.nextAttackAt) {
          drone.nextAttackAt = Date.now() + 1500
          limbo.applyDamage(8)
        }
      }

      if (drone.age >= drone.maxAge) {
        spawnBurst(pos, Color4.create(1, 0.2, 0.1, 1), 10, 1.0)
        engine.removeEntity(drone.entity)
        this.drones.splice(i, 1)
      }
    }
  }

  destroyNearest(count: number): number {
    let destroyed = 0
    while (destroyed < count && this.drones.length > 0) {
      const drone = this.drones.shift()
      if (!drone) break
      const t = Transform.get(drone.entity)
      spawnBurst(t.position, Color4.create(1, 0.85, 0.2, 1), 14, 1.2)
      engine.removeEntity(drone.entity)
      destroyed += 1
    }
    matchStats.onDroneKill(destroyed)
    return destroyed
  }

  getActiveCount(): number {
    return this.drones.length
  }

  reset(): void {
    for (const drone of this.drones) {
      engine.removeEntity(drone.entity)
    }
    this.drones = []
  }
}

export const droneSystem = new DroneSystem()