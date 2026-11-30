import {
  Billboard,
  BillboardMode,
  ColliderLayer,
  engine,
  Entity,
  InputAction,
  Material,
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextShape,
  Transform,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { session } from '../state/session'
import { gameLoop } from './gameLoop'

const START_BUTTON_POSITIONS = [
  Vector3.create(27.05, 4.15, 21.15),
  Vector3.create(4.95, 4.15, 10.85)
]

class MissionStartSystem {
  private buttons: Entity[] = []

  init(): void {
    for (const position of START_BUTTON_POSITIONS) {
      const button = engine.addEntity()
      Transform.create(button, {
        position,
        scale: Vector3.create(1.25, 0.45, 0.08)
      })
      MeshRenderer.setBox(button)
      Material.setPbrMaterial(button, {
        albedoColor: Color4.create(0.05, 0.9, 0.35, 1),
        emissiveColor: Color4.create(0.03, 1, 0.25, 1),
        emissiveIntensity: 2.2,
        metallic: 0.15,
        roughness: 0.25
      })
      MeshCollider.setBox(button, ColliderLayer.CL_POINTER)
      Billboard.create(button, { billboardMode: BillboardMode.BM_ALL })
      VisibilityComponent.create(button, { visible: true })
      TextShape.create(button, {
        text: 'START MISSION',
        fontSize: 0.82,
        textColor: Color4.Black(),
        outlineColor: Color4.create(0.01, 0.15, 0.05, 1),
        outlineWidth: 0.04
      })

      pointerEventsSystem.onPointerDown(
        {
          entity: button,
          opts: {
            button: InputAction.IA_POINTER,
            hoverText: 'START MISSION',
            maxDistance: 16
          }
        },
        () => {
          if (session.phase === 'idle') gameLoop.startMission()
        }
      )

      this.buttons.push(button)
    }
  }

  update(): void {
    const visible = session.phase === 'idle'
    for (const button of this.buttons) {
      const visibility = VisibilityComponent.getMutable(button)
      if (visibility.visible !== visible) visibility.visible = visible
    }
  }
}

export const missionStartSystem = new MissionStartSystem()