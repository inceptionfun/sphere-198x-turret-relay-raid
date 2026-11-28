import {
  engine,
  Entity,
  Transform,
  MeshRenderer,
  MeshCollider,
  Material,
  ColliderLayer,
  GltfContainer
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion, Color4 } from '@dcl/sdk/math'

export const ARENA_CENTER = Vector3.create(8.0, 2.0, 16.0)
export const BOSS_POS = Vector3.create(8.0, 5.8, 16.0)
export const LIMBO_POS = Vector3.create(1.8, 11.5, 9.5)

const MODEL_RING = 'assets/models/orbital_ring_deck.glb'
const MODEL_BOSS = 'assets/models/boss_sphere_core.glb'
const MODEL_SHIELD = 'assets/models/boss_shield_arc.glb'
const MODEL_TURRET = 'assets/models/turret_modular.glb'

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
  // 1. ORBITAL RING DECK VISUAL + INVISIBLE PHYSICS GUARDRAILS
  const ringVisual = engine.addEntity()
  Transform.create(ringVisual, { position: Vector3.create(ARENA_CENTER.x, ARENA_CENTER.y - 0.2, ARENA_CENTER.z) })
  GltfContainer.create(ringVisual, { src: MODEL_RING })

  const segments = 24
  const ringMidRadius = 6.2
  const deckWidth = 3.2
  const segmentLength = (2 * Math.PI * ringMidRadius) / segments + 0.15

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const x = ARENA_CENTER.x + Math.sin(angle) * ringMidRadius
    const z = ARENA_CENTER.z + Math.cos(angle) * ringMidRadius
    const rotY = (angle * 180) / Math.PI

    // Invisible floor collider for the catwalk.
    const floorTile = engine.addEntity()
    Transform.create(floorTile, {
      position: Vector3.create(x, ARENA_CENTER.y - 0.2, z),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 0.4, deckWidth)
    })
    MeshCollider.setBox(floorTile)

    // Invisible inner rail at the well edge.
    const innerRail = engine.addEntity()
    Transform.create(innerRail, {
      position: Vector3.create(ARENA_CENTER.x + Math.sin(angle) * 4.55, ARENA_CENTER.y + 0.75, ARENA_CENTER.z + Math.cos(angle) * 4.55),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.5, 0.25)
    })
    MeshCollider.setBox(innerRail, ColliderLayer.CL_PHYSICS)

    // Invisible outer rail.
    const outerRail = engine.addEntity()
    Transform.create(outerRail, {
      position: Vector3.create(ARENA_CENTER.x + Math.sin(angle) * 7.85, ARENA_CENTER.y + 0.75, ARENA_CENTER.z + Math.cos(angle) * 7.85),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.5, 0.25)
    })
    MeshCollider.setBox(outerRail, ColliderLayer.CL_PHYSICS)
  }

  // 2. BOSS SPHERE (GLB + collision)
  const bossRoot = engine.addEntity()
  Transform.create(bossRoot, { position: BOSS_POS, scale: Vector3.create(1, 1, 1) })

  const bossVisual = engine.addEntity()
  Transform.create(bossVisual, { parent: bossRoot })
  GltfContainer.create(bossVisual, { src: MODEL_BOSS })
  MeshCollider.setSphere(bossVisual)

  // 3. ROTATING SHIELD PIVOT + GLB ARC
  const shieldPivot = engine.addEntity()
  Transform.create(shieldPivot, { parent: bossRoot, position: Vector3.Zero() })

  const shieldArc = engine.addEntity()
  Transform.create(shieldArc, { parent: shieldPivot, position: Vector3.Zero(), scale: Vector3.create(1, 1, 1) })
  GltfContainer.create(shieldArc, { src: MODEL_SHIELD })
  MeshCollider.setSphere(shieldArc)

  // 4. EIGHT COLOR-CODED TURRETS (GLB bodies, positions and rotations intact)
  const turretSpecs: Array<{ type: TurretNode['type'] }> = [
    { type: 'FLAK' },
    { type: 'KINETIC' },
    { type: 'EMP' },
    { type: 'PLASMA' },
    { type: 'RAILGUN' },
    { type: 'PLASMA' },
    { type: 'EMP' },
    { type: 'KINETIC' }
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

    const body = engine.addEntity()
    Transform.create(body, { parent: root })
    GltfContainer.create(body, { src: MODEL_TURRET })
    MeshCollider.setBox(body)

    turrets.push({ index: i, type: turretSpecs[i].type, root, barrel: body, basePos: pos })
  }

  return { bossRoot, shieldPivot, turrets }
}
