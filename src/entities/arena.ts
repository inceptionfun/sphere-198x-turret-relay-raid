import { engine, Entity, Material, MeshCollider, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout } from '../config'

function box(position: Vector3, size: Vector3, color: Color4, collider = true): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position, scale: size })
  MeshRenderer.setBox(e)
  if (collider) MeshCollider.setBox(e)
  Material.setPbrMaterial(e, { albedoColor: color, metallic: 0.4, roughness: 0.6 })
  return e
}

export class Arena {
  init(): void {
    box(SceneLayout.deckPosition, SceneLayout.deckSize, Color4.fromHexString('#222b36'))
    box(SceneLayout.limboPosition, Vector3.create(6, 0.5, 6), Color4.fromHexString('#3a1f2b'))
    box(Vector3.create(SceneLayout.limboPosition.x, SceneLayout.limboPosition.y + 1, SceneLayout.limboPosition.z), Vector3.create(5, 0.2, 5), Color4.fromHexString('#6a4c93'))
  }
}
export const arena = new Arena()
