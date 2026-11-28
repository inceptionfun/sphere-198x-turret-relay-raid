import { engine, Entity, Material, MeshCollider, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { RING_CENTER, RING_INNER_RADIUS, RING_OUTER_RADIUS, SceneLayout } from '../config'

function box(position: Vector3, size: Vector3, color: Color4, collider = true): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position, scale: size })
  MeshRenderer.setBox(e)
  if (collider) MeshCollider.setBox(e)
  Material.setPbrMaterial(e, { albedoColor: color, metallic: 0.4, roughness: 0.6 })
  return e
}

function cylinder(position: Vector3, radius: number, height: number, color: Color4, collider = true): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position, scale: Vector3.create(radius * 2, height, radius * 2) })
  MeshRenderer.setCylinder(e)
  if (collider) MeshCollider.setCylinder(e)
  Material.setPbrMaterial(e, { albedoColor: color, metallic: 0.4, roughness: 0.6 })
  return e
}

class Arena {
  init(): void {
    // Ring deck visual: large outer disc + dark inner well disc.
    cylinder(Vector3.create(RING_CENTER.x, 1.8, RING_CENTER.z), RING_OUTER_RADIUS, 0.4, Color4.fromHexString('#222b36'))
    cylinder(Vector3.create(RING_CENTER.x, 1.0, RING_CENTER.z), RING_INNER_RADIUS, 1.6, Color4.fromHexString('#050a0e'))

    // Invisible guard colliders around inner and outer edges.
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2
      const inner = Vector3.create(
        RING_CENTER.x + Math.sin(angle) * RING_INNER_RADIUS,
        2.5,
        RING_CENTER.z + Math.cos(angle) * RING_INNER_RADIUS
      )
      const outer = Vector3.create(
        RING_CENTER.x + Math.sin(angle) * RING_OUTER_RADIUS,
        2.5,
        RING_CENTER.z + Math.cos(angle) * RING_OUTER_RADIUS
      )
      const innerCollider = engine.addEntity()
      Transform.create(innerCollider, { position: inner, scale: Vector3.create(0.6, 3, 0.6) })
      MeshCollider.setBox(innerCollider)

      const outerCollider = engine.addEntity()
      Transform.create(outerCollider, { position: outer, scale: Vector3.create(0.6, 3, 0.6) })
      MeshCollider.setBox(outerCollider)
    }

    // Radar consoles (decorative telemetry screens).
    box(SceneLayout.consoleWest, Vector3.create(1.6, 1.4, 0.8), Color4.fromHexString('#003344'))
    box(SceneLayout.consoleEast, Vector3.create(1.6, 1.4, 0.8), Color4.fromHexString('#003344'))

    // Spectral Limbo tower.
    box(SceneLayout.limboTowerPosition, Vector3.create(3.2, 0.4, 3.2), Color4.fromHexString('#3a1f2b'))
  }
}

export const arena = new Arena()
