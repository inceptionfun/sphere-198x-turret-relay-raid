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
import {
  BOSS_POSITION,
  BOSS_RADIUS,
  LIMBO_POSITION,
  PLATFORM_CENTER,
  TurretDefs,
  TurretKind
} from '../config'

const MODEL_RING = 'assets/models/orbital_ring_deck.glb'
const MODEL_BOSS = 'assets/models/boss_sphere_core.glb'
const MODEL_SHIELD = 'assets/models/boss_shield_arc.glb'
// Eight normalized Blender-processed turret variants, one per relay slot.
const TURRET_MODELS = [
  'assets/models/turret_01.glb',
  'assets/models/turret_02.glb',
  'assets/models/turret_03.glb',
  'assets/models/turret_04.glb',
  'assets/models/turret_05.glb',
  'assets/models/turret_06.glb',
  'assets/models/turret_07.glb',
  'assets/models/turret_08.glb'
]

export interface TurretNode {
  index: number
  type: TurretKind
  root: Entity
  body: Entity
  basePos: Vector3
}

export interface ArenaRefs {
  bossRoot: Entity
  shieldPivot: Entity
  turrets: TurretNode[]
}

function turretYaw(position: Vector3): number {
  return (Math.atan2(BOSS_POSITION.x - position.x, BOSS_POSITION.z - position.z) * 180) / Math.PI
}

export function buildOrbitalArena(): ArenaRefs {
  // 1. Orbital ring deck GLB (x2 radial scale; top surface at world Y = 2)
  const deckVisual = engine.addEntity()
  Transform.create(deckVisual, {
    position: PLATFORM_CENTER,
    scale: Vector3.create(RADIAL_SCALE, RADIAL_SCALE, RADIAL_SCALE)
  })
  GltfContainer.create(deckVisual, { src: MODEL_RING })

  // Ring colliders: 24 floor segments + inner/outer guard rails.
  // Inner radius 4.6 * 2 = 9.2, outer radius 7.8 * 2 = 15.6.
  const innerRadius = 4.6 * RADIAL_SCALE
  const outerRadius = 7.8 * RADIAL_SCALE
  const ringMidRadius = (innerRadius + outerRadius) * 0.5
  const deckWidth = outerRadius - innerRadius
  const segments = 24
  const segmentLength = (2 * Math.PI * ringMidRadius) / segments + 0.15

  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2
    const x = PLATFORM_CENTER.x + Math.sin(angle) * ringMidRadius
    const z = PLATFORM_CENTER.z + Math.cos(angle) * ringMidRadius
    const rotY = (angle * 180) / Math.PI

    const floorTile = engine.addEntity()
    Transform.create(floorTile, {
      position: Vector3.create(x, PLATFORM_CENTER.y - 0.2, z),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 0.4, deckWidth)
    })
    MeshCollider.setBox(floorTile)

    const innerRail = engine.addEntity()
    Transform.create(innerRail, {
      position: Vector3.create(
        PLATFORM_CENTER.x + Math.sin(angle) * (innerRadius - 0.05),
        PLATFORM_CENTER.y + 0.9,
        PLATFORM_CENTER.z + Math.cos(angle) * (innerRadius - 0.05)
      ),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.8, 0.3)
    })
    MeshCollider.setBox(innerRail, ColliderLayer.CL_PHYSICS)

    const outerRail = engine.addEntity()
    Transform.create(outerRail, {
      position: Vector3.create(
        PLATFORM_CENTER.x + Math.sin(angle) * (outerRadius + 0.05),
        PLATFORM_CENTER.y + 0.9,
        PLATFORM_CENTER.z + Math.cos(angle) * (outerRadius + 0.05)
      ),
      rotation: Quaternion.fromEulerDegrees(0, rotY, 0),
      scale: Vector3.create(segmentLength, 1.8, 0.3)
    })
    MeshCollider.setBox(outerRail, ColliderLayer.CL_PHYSICS)
  }

  // Invisible skybox boundary walls: keep players inside the 2x2 scene.
  const boundaryWalls = [
    { pos: Vector3.create(16, 4, 0.2), scale: Vector3.create(32, 8, 0.4) },
    { pos: Vector3.create(16, 4, 31.8), scale: Vector3.create(32, 8, 0.4) },
    { pos: Vector3.create(0.2, 4, 16), scale: Vector3.create(0.4, 8, 32) },
    { pos: Vector3.create(31.8, 4, 16), scale: Vector3.create(0.4, 8, 32) }
  ]
  for (const wall of boundaryWalls) {
    const entity = engine.addEntity()
    Transform.create(entity, { position: wall.pos, scale: wall.scale })
    MeshCollider.setBox(entity, ColliderLayer.CL_PHYSICS)
  }

  // 2. Boss Sphere GLB (radius 2.8m at origin of the GLB) + sphere collider
  const bossRoot = engine.addEntity()
  Transform.create(bossRoot, {
    position: BOSS_POSITION,
    scale: Vector3.create(RADIAL_SCALE, RADIAL_SCALE, RADIAL_SCALE)
  })

  const bossVisual = engine.addEntity()
  Transform.create(bossVisual, { parent: bossRoot })
  GltfContainer.create(bossVisual, { src: MODEL_BOSS })
  MeshCollider.setSphere(bossVisual)

  // Explicit physical collider for player-boss contact damage.
  const bossCollider = engine.addEntity()
  Transform.create(bossCollider, {
    parent: bossRoot,
    position: Vector3.Zero(),
    scale: Vector3.create(BOSS_RADIUS * RADIAL_SCALE, BOSS_RADIUS * RADIAL_SCALE, BOSS_RADIUS * RADIAL_SCALE)
  })
  MeshCollider.setSphere(bossCollider, ColliderLayer.CL_PHYSICS)

  // 3. Rotating energy shield GLB, pivot at boss centre. The GLB cap is centred on its own origin.
  const shieldPivot = engine.addEntity()
  Transform.create(shieldPivot, { parent: bossRoot, position: Vector3.Zero() })

  const shieldArc = engine.addEntity()
  Transform.create(shieldArc, { parent: shieldPivot, position: Vector3.Zero() })
  GltfContainer.create(shieldArc, { src: MODEL_SHIELD })
  MeshCollider.setSphere(shieldArc)

  // 4. Eight colour-coded turrets. Positions/yaw come from config; each turret GLB has ground pivot at (0,0,0).
  const turrets: TurretNode[] = []

  for (let i = 0; i < TurretDefs.length; i++) {
    const def = TurretDefs[i]
    const yawDeg = turretYaw(def.position)

    const root = engine.addEntity()
    Transform.create(root, {
      position: def.position,
      rotation: Quaternion.fromEulerDegrees(0, yawDeg, 0)
    })

    const body = engine.addEntity()
    Transform.create(body, { parent: root })
    GltfContainer.create(body, { src: TURRET_MODELS[i % TURRET_MODELS.length] })
    MeshCollider.setBox(body)

    turrets.push({ index: i, type: def.kind, root, body, basePos: def.position })
  }

  // 5. Spectral Limbo balcony (gameplay penalty platform)
  const limboRoot = engine.addEntity()
  Transform.create(limboRoot, { position: LIMBO_POSITION })

  const limboFloor = engine.addEntity()
  Transform.create(limboFloor, {
    parent: limboRoot,
    position: Vector3.Zero(),
    scale: Vector3.create(4, 0.3, 4)
  })
  MeshRenderer.setBox(limboFloor)
  MeshCollider.setBox(limboFloor)
  Material.setPbrMaterial(limboFloor, {
    albedoColor: Color4.create(0.1, 0.25, 0.35, 0.85),
    emissiveColor: Color4.create(0.0, 0.6, 0.9, 1),
    emissiveIntensity: 0.8
  })

  const railHeight = 1.0
  const railThick = 0.06
  const railY = 0.15 + railHeight / 2
  const half = 2
  const railColor = Color4.create(0.53, 0.8, 1.0, 0.35)
  const railings = [
    { pos: Vector3.create(0, railY, -half), scale: Vector3.create(4, railHeight, railThick) },
    { pos: Vector3.create(0, railY, half), scale: Vector3.create(4, railHeight, railThick) },
    { pos: Vector3.create(-half, railY, 0), scale: Vector3.create(railThick, railHeight, 4) },
    { pos: Vector3.create(half, railY, 0), scale: Vector3.create(railThick, railHeight, 4) }
  ]
  for (const rail of railings) {
    const e = engine.addEntity()
    Transform.create(e, { parent: limboRoot, position: rail.pos, scale: rail.scale })
    MeshRenderer.setBox(e)
    MeshCollider.setBox(e, ColliderLayer.CL_PHYSICS)
    Material.setPbrMaterial(e, {
      albedoColor: railColor,
      metallic: 0.1,
      roughness: 0.05
    })
  }

  return { bossRoot, shieldPivot, turrets }
}

export const RADIAL_SCALE = 2.0

export const ARENA_CENTER = PLATFORM_CENTER
export const BOSS_POS = BOSS_POSITION
export const LIMBO_POS = LIMBO_POSITION