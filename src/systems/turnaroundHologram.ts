import { engine, Entity, GltfContainer, Material, MeshRenderer, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'

const HOLOGRAM_POS = Vector3.create(4, 4.8, 27)
const MODEL_SCALE = 3.4

class TurnaroundHologram {
  private root!: Entity
  private angle = 0

  init(): void {
    this.root = engine.addEntity()
    Transform.create(this.root, {
      position: HOLOGRAM_POS,
      scale: Vector3.create(MODEL_SCALE, MODEL_SCALE, MODEL_SCALE)
    })
    GltfContainer.create(this.root, { src: 'assets/models/turnaround_reference.glb' })

    const base = engine.addEntity()
    Transform.create(base, {
      position: Vector3.create(HOLOGRAM_POS.x, 2.15, HOLOGRAM_POS.z),
      scale: Vector3.create(4.2, 0.08, 4.2)
    })
    MeshRenderer.setCylinder(base)
    Material.setPbrMaterial(base, {
      albedoColor: Color4.create(0.02, 0.15, 0.22, 0.8),
      emissiveColor: Color4.create(0.05, 0.75, 1, 1),
      emissiveIntensity: 2.0,
      metallic: 0.3,
      roughness: 0.2
    })

    const label = engine.addEntity()
    Transform.create(label, {
      position: Vector3.create(HOLOGRAM_POS.x, 6.7, HOLOGRAM_POS.z)
    })
    TextShape.create(label, {
      text: 'TURNAROUND REFERENCE',
      fontSize: 1.1,
      textColor: Color4.White(),
      outlineColor: Color3.Black(),
      outlineWidth: 0.12
    })
  }

  update(dt: number): void {
    if (!this.root) return
    this.angle = (this.angle + 18 * dt) % 360
    Transform.getMutable(this.root).rotation = {
      x: 0,
      y: Math.sin((this.angle * Math.PI) / 360),
      z: 0,
      w: Math.cos((this.angle * Math.PI) / 360)
    }
  }
}

export const turnaroundHologram = new TurnaroundHologram()