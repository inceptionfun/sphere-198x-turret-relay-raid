import {
  engine,
  Entity,
  Transform,
  MeshRenderer,
  MeshCollider,
  Material,
  ColliderLayer
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion, Color4 } from '@dcl/sdk/math'

// ентр кольцевой арены на 2 смежных парцелах (16m x 32m)
export const ARENA_CENTER = Vector3.create(8.0, 2.0, 16.0)
export const BOSS_POS = Vector3.create(8.0, 5.8, 16.0)
export const LIMBO_POS = Vector3.create(1.8, 11.5, 9.5)

export interface TurretNode {
  index: number
  type: 'FLAK' | 'KINETIC' | 'EMP' | 'PLASMA' | 'RAILGUN'
  root: Entity
  barrel: Entity
  basePos: Vector3
}

export interface ArenaRefs {
  bossRoot: Entity
  shieldPivot: Entity
  turrets: TurretNode[]
}

export function buildOrbitalArena(): ArenaRefs {
  // 1. ЬЯ   Ы Я (24 сегмента по кругу)
  const segments = 24
  const ringMidRadius = 6.2
  const deckWidth = 3.2
  const segmentLength = (2 * Math.PI * ringMidRadius) / segments + 0.15

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const x = ARENA_CENTER.x + Math.sin(angle) * ringMidRadius
    const z = ARENA_CENTER.z + Math.cos(angle) * ringMidRadius
    const rotY = (angle * 180) / Math.PI

    const floorTile = engine.addEntity()
    Transform.create(floorTile, {
      position: Vector3.create(x, ARENA_CENTER.y - 0.2, z),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 0.4, deckWidth)
    })
    MeshRenderer.setBox(floorTile)
    MeshCollider.setBox(floorTile)
    Material.setPbrMaterial(floorTile, {
      albedoColor: i % 2 === 0 ? Color4.create(0.18, 0.21, 0.26, 1) : Color4.create(0.14, 0.16, 0.2, 1),
      metallic: 0.7,
      roughness: 0.4
    })

    const innerRail = engine.addEntity()
    Transform.create(innerRail, {
      position: Vector3.create(
        ARENA_CENTER.x + Math.sin(angle) * 4.55,
        ARENA_CENTER.y + 0.75,
        ARENA_CENTER.z + Math.cos(angle) * 4.55
      ),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.5, 0.25)
    })
    MeshCollider.setBox(innerRail, ColliderLayer.CL_PHYSICS)

    const outerRail = engine.addEntity()
    Transform.create(outerRail, {
      position: Vector3.create(
        ARENA_CENTER.x + Math.sin(angle) * 7.85,
        ARENA_CENTER.y + 0.75,
        ARENA_CENTER.z + Math.cos(angle) * 7.85
      ),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.5, 0.25)
    })
    MeshCollider.setBox(outerRail, ColliderLayer.CL_PHYSICS)
  }

  // 2. СС-С
  const bossRoot = engine.addEntity()
  Transform.create(bossRoot, { position: BOSS_POS, scale: Vector3.create(1, 1, 1) })

  const bossCoreMesh = engine.addEntity()
  Transform.create(bossCoreMesh, { parent: bossRoot, scale: Vector3.create(5.6, 5.6, 5.6) })
  MeshRenderer.setSphere(bossCoreMesh)
  MeshCollider.setSphere(bossCoreMesh)
  Material.setPbrMaterial(bossCoreMesh, {
    albedoColor: Color4.create(0.15, 0.17, 0.22, 1),
    metallic: 0.85,
    roughness: 0.3
  })

  const coreLensColors = [
    { pos: Vector3.create(0, 0, -2.75), color: Color4.create(1.0, 0.45, 0.05, 1) },
    { pos: Vector3.create(0, 0, 2.75), color: Color4.create(0.0, 0.9, 1.0, 1) },
    { pos: Vector3.create(-2.75, 0, 0), color: Color4.create(0.0, 0.9, 1.0, 1) },
    { pos: Vector3.create(2.75, 0, 0), color: Color4.create(1.0, 0.45, 0.05, 1) }
  ]
  for (const lens of coreLensColors) {
    const eye = engine.addEntity()
    Transform.create(eye, { parent: bossRoot, position: lens.pos, scale: Vector3.create(1.3, 1.3, 1.3) })
    MeshRenderer.setSphere(eye)
    Material.setPbrMaterial(eye, {
      albedoColor: lens.color,
      emissiveColor: lens.color,
      emissiveIntensity: 3.5
    })
  }

  // 3. ЩЩСЯ С ЬЫ ЩТ
  const shieldPivot = engine.addEntity()
  Transform.create(shieldPivot, { parent: bossRoot, position: Vector3.Zero() })

  const shieldArc = engine.addEntity()
  Transform.create(shieldArc, {
    parent: shieldPivot,
    position: Vector3.create(0, 0, -3.55),
    scale: Vector3.create(4.2, 4.4, 0.45)
  })
  MeshRenderer.setSphere(shieldArc)
  MeshCollider.setSphere(shieldArc)
  Material.setPbrMaterial(shieldArc, {
    albedoColor: Color4.create(0.05, 0.85, 1.0, 0.38),
    emissiveColor: Color4.create(0.0, 0.8, 1.0, 1),
    emissiveIntensity: 1.8
  })

  // 4. 8 ТЫХ Т
  const turretSpecs: Array<{ type: TurretNode['type']; color: Color4 }> = [
    { type: 'FLAK', color: Color4.create(0.15, 0.9, 0.35, 1) },
    { type: 'KINETIC', color: Color4.create(1.0, 0.82, 0.1, 1) },
    { type: 'EMP', color: Color4.create(0.0, 0.9, 1.0, 1) },
    { type: 'PLASMA', color: Color4.create(1.0, 0.42, 0.08, 1) },
    { type: 'RAILGUN', color: Color4.create(0.72, 0.25, 1.0, 1) },
    { type: 'PLASMA', color: Color4.create(1.0, 0.42, 0.08, 1) },
    { type: 'EMP', color: Color4.create(0.0, 0.9, 1.0, 1) },
    { type: 'KINETIC', color: Color4.create(1.0, 0.82, 0.1, 1) }
  ]

  const turrets: TurretNode[] = []
  const turretRadius = 5.8

  for (let i = 0; i < 8; i++) {
    const angle = (i * 45 * Math.PI) / 180
    const tx = ARENA_CENTER.x - Math.sin(angle) * turretRadius
    const tz = ARENA_CENTER.z - Math.cos(angle) * turretRadius
    const pos = Vector3.create(tx, ARENA_CENTER.y, tz)

    const root = engine.addEntity()
    const yawDeg = (i * 45) % 360
    Transform.create(root, { position: pos, rotation: Quaternion.fromEulerDegrees(0, yawDeg, 0) })

    const base = engine.addEntity()
    Transform.create(base, { parent: root, position: Vector3.create(0, 0.55, 0), scale: Vector3.create(1.1, 1.1, 1.1) })
    MeshRenderer.setBox(base)
    MeshCollider.setBox(base)
    Material.setPbrMaterial(base, {
      albedoColor: turretSpecs[i].color,
      metallic: 0.5,
      roughness: 0.35
    })

    const barrel = engine.addEntity()
    Transform.create(barrel, {
      parent: root,
      position: Vector3.create(0, 1.15, 0.35),
      rotation: Quaternion.fromEulerDegrees(-32, 0, 0),
      scale: Vector3.create(0.28, 0.28, 1.35)
    })
    MeshRenderer.setCylinder(barrel)
    Material.setPbrMaterial(barrel, {
      albedoColor: Color4.create(0.2, 0.22, 0.25, 1),
      emissiveColor: turretSpecs[i].color,
      emissiveIntensity: 0.6
    })

    turrets.push({ index: i, type: turretSpecs[i].type, root, barrel, basePos: pos })
  }

  // 5. ЫШ ШТ 
  const limboFloor = engine.addEntity()
  Transform.create(limboFloor, {
    position: LIMBO_POS,
    rotation: Quaternion.fromEulerDegrees(0, 35, 0),
    scale: Vector3.create(3.4, 0.3, 3.4)
  })
  MeshRenderer.setBox(limboFloor)
  MeshCollider.setBox(limboFloor)
  Material.setPbrMaterial(limboFloor, {
    albedoColor: Color4.create(0.1, 0.25, 0.35, 0.85),
    emissiveColor: Color4.create(0.0, 0.6, 0.9, 1),
    emissiveIntensity: 0.8
  })

  return { bossRoot, shieldPivot, turrets }
}
