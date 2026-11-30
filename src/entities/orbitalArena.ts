import {
  engine,
  Entity,
  Transform,
  MeshRenderer,
  MeshCollider,
  Material,
  ColliderLayer,
  GltfContainer,
  LightSource
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion, Color3, Color4 } from '@dcl/sdk/math'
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
const MODEL_TURRET_BASE = 'assets/models/turret_emp_base.glb'
const MODEL_TURRET_YAW = 'assets/models/turret_emp_yaw.glb'
const MODEL_TURRET_PITCH = 'assets/models/turret_emp_pitch.glb'
const TURRET_YAW_PIVOT_Y = 0.504
const TURRET_PITCH_LOCAL_Y = 0.612
const TURRET_MODEL_FORWARD_OFFSET_DEG = 270
export interface TurretNode {
  index: number
  type: TurretKind
  root: Entity
  body: Entity
  recoilEntity: Entity
  recoilHome: Vector3
  basePos: Vector3
}

export interface ArenaRefs {
  bossRoot: Entity
  shieldPivot: Entity
  turrets: TurretNode[]
}

function turretYaw(position: Vector3): number {
  // The rig's barrel is authored along local -X. The extra 270-degree offset
  // applies the requested 180-degree horizontal flip from the previous facing.
  const baseYaw = (Math.atan2(BOSS_POSITION.x - position.x, BOSS_POSITION.z - position.z) * 180) / Math.PI
  return baseYaw + TURRET_MODEL_FORWARD_OFFSET_DEG
}

function addTurretCollider(root: Entity): Entity {
  const collider = engine.addEntity()
  Transform.create(collider, {
    parent: root,
    position: Vector3.create(0, 0.9, 0),
    scale: Vector3.create(2.0, 1.8, 1.5)
  })
  MeshCollider.setBox(collider, ColliderLayer.CL_PHYSICS | ColliderLayer.CL_POINTER)
  return collider
}

function addStaticBoxCollider(position: Vector3, scale: Vector3, pointer = false): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { position, scale })
  MeshCollider.setBox(
    entity,
    pointer
      ? ColliderLayer.CL_PHYSICS | ColliderLayer.CL_POINTER
      : ColliderLayer.CL_PHYSICS
  )
  return entity
}

function deckLocalToWorld(x: number, y: number, z: number): Vector3 {
  return Vector3.create(
    PLATFORM_CENTER.x + x * RADIAL_SCALE,
    PLATFORM_CENTER.y + y * RADIAL_SCALE,
    PLATFORM_CENTER.z + z * RADIAL_SCALE
  )
}
function addDeckBoxCollider(
  x: number,
  y: number,
  z: number,
  sizeX: number,
  sizeY: number,
  sizeZ: number
): void {
  addStaticBoxCollider(
    deckLocalToWorld(x, y, z),
    Vector3.create(sizeX * RADIAL_SCALE, sizeY * RADIAL_SCALE, sizeZ * RADIAL_SCALE)
  )
}

export function buildOrbitalArena(): ArenaRefs {
  // 1. Orbital ring deck GLB (x2 radial scale; top surface at world Y = 2)
  const deckVisual = engine.addEntity()
  Transform.create(deckVisual, {
    position: PLATFORM_CENTER,
    scale: Vector3.create(RADIAL_SCALE, RADIAL_SCALE, RADIAL_SCALE)
  })
  GltfContainer.create(deckVisual, { src: MODEL_RING })

  // Non-floor platform props from the deck GLB: radar consoles, tower posts,
  // lower tower beams and the tower platform. The deck floor itself is covered
  // by the ring segment colliders below.
  // Radar display props use their exact GLB node bounds. Each console has a
  // separate pedestal/body collider and a screen collider; deck scale is applied
  // by addDeckBoxCollider().
  //
  // RadarConsole: local center (5.6191, 0.55, 2.6202), bounds 0.8231 x 1.1240 x 0.9682
  // RadarScreen:  local center (5.7097, 1.15, 2.6625), bounds 0.4501 x 0.3963 x 0.6709
  addDeckBoxCollider(5.6191, 0.55, 2.6202, 0.8231, 1.1240, 0.9682)
  addDeckBoxCollider(5.7097, 1.15, 2.6625, 0.4501, 0.3963, 0.6709)
  addDeckBoxCollider(-5.6191, 0.55, -2.6202, 0.8231, 1.1240, 0.9682)
  addDeckBoxCollider(-5.7097, 1.15, -2.6625, 0.4501, 0.3963, 0.6709)

  addStaticBoxCollider(deckLocalToWorld(-7.3, 4.75, 1.1), Vector3.create(0.32, 19.0, 0.32))
  addStaticBoxCollider(deckLocalToWorld(-7.3, 4.75, -1.1), Vector3.create(0.32, 19.0, 0.32))
  addStaticBoxCollider(deckLocalToWorld(-5.1, 4.75, 1.1), Vector3.create(0.32, 19.0, 0.32))
  addStaticBoxCollider(deckLocalToWorld(-5.1, 4.75, -1.1), Vector3.create(0.32, 19.0, 0.32))

  addStaticBoxCollider(deckLocalToWorld(-7.3, 1.9, 0), Vector3.create(0.12, 0.12, 2.2))
  addStaticBoxCollider(deckLocalToWorld(-6.2, 1.9, -1.1), Vector3.create(2.2, 0.12, 0.12))
  addStaticBoxCollider(deckLocalToWorld(-5.1, 1.9, 0), Vector3.create(0.12, 0.12, 2.2))
  addStaticBoxCollider(deckLocalToWorld(-6.2, 1.9, 1.1), Vector3.create(2.2, 0.12, 0.12))

  addStaticBoxCollider(deckLocalToWorld(-6.2, 9.5, 0), Vector3.create(2.84, 0.28, 2.84))

  // Searchlight mounted on the tower platform, aimed at the combat deck.
  const searchlight = engine.addEntity()
  const searchlightPosition = deckLocalToWorld(-6.2, 9.65, 0)
  Transform.create(searchlight, {
    position: searchlightPosition,
    rotation: Quaternion.fromLookAt(searchlightPosition, Vector3.create(PLATFORM_CENTER.x, PLATFORM_CENTER.y, PLATFORM_CENTER.z)),
    scale: Vector3.create(0.55, 0.55, 0.75)
  })
  MeshRenderer.setCylinder(searchlight)
  Material.setPbrMaterial(searchlight, {
    albedoColor: Color4.create(0.95, 0.97, 1, 1),
    emissiveColor: Color4.create(0.8, 0.92, 1, 1),
    emissiveIntensity: 3.0,
    metallic: 0.35,
    roughness: 0.2
  })
  LightSource.create(searchlight, {
    type: LightSource.Type.Spot({ innerAngle: 18, outerAngle: 46 }),
    color: Color3.White(),
    intensity: 120000,
    range: 40,
    shadow: false
  })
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
    MeshCollider.setBox(floorTile, ColliderLayer.CL_PHYSICS)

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

  // Continuous invisible containment wall around the combat ring. The existing
  // rails are decorative and can be jumped over; this taller segmented wall is
  // the physical guarantee that a player cannot leave the arena during a run.
  const containmentSegments = 32
  const containmentRadius = outerRadius + 0.15
  const containmentHeight = 6
  const containmentLength = (2 * Math.PI * containmentRadius) / containmentSegments + 0.25
  for (let i = 0; i < containmentSegments; i++) {
    const angle = (i / containmentSegments) * Math.PI * 2
    const wall = engine.addEntity()
    Transform.create(wall, {
      position: Vector3.create(
        PLATFORM_CENTER.x + Math.sin(angle) * containmentRadius,
        PLATFORM_CENTER.y + containmentHeight / 2,
        PLATFORM_CENTER.z + Math.cos(angle) * containmentRadius
      ),
      rotation: Quaternion.fromEulerDegrees(0, (angle * 180) / Math.PI, 0),
      scale: Vector3.create(containmentLength, containmentHeight, 0.35)
    })
    MeshCollider.setBox(wall, ColliderLayer.CL_PHYSICS)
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

  // 3. Rotating energy shield GLB, pivot at boss centre. The GLB cap is centred on its own origin.
  const shieldPivot = engine.addEntity()
  Transform.create(shieldPivot, { parent: bossRoot, position: Vector3.Zero() })

  const shieldArc = engine.addEntity()
  Transform.create(shieldArc, { parent: shieldPivot, position: Vector3.Zero() })
  GltfContainer.create(shieldArc, { src: MODEL_SHIELD })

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

    // Every relay slot uses the same rigged turret, split into pivot-correct
    // GLBs so the pitch node can recoil independently from the base and yaw.
    const base = engine.addEntity()
    Transform.create(base, { parent: root })
    GltfContainer.create(base, { src: MODEL_TURRET_BASE })
    const turretCollider = addTurretCollider(root)

    const yaw = engine.addEntity()
    Transform.create(yaw, {
      parent: base,
      position: Vector3.create(0, TURRET_YAW_PIVOT_Y, 0)
    })
    GltfContainer.create(yaw, { src: MODEL_TURRET_YAW })

    const pitch = engine.addEntity()
    Transform.create(pitch, {
      parent: yaw,
      position: Vector3.create(0, TURRET_PITCH_LOCAL_Y, 0)
    })
    GltfContainer.create(pitch, { src: MODEL_TURRET_PITCH })
    turrets.push({
      index: i,
      type: def.kind,
      root,
      body: turretCollider,
      recoilEntity: pitch,
      recoilHome: Vector3.create(0, TURRET_PITCH_LOCAL_Y, 0),
      basePos: def.position
    })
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

  // Invisible limbo cage: tall physical walls plus a ceiling keep the player
  // inside the balcony until the limbo timer expires and the scene teleports
  // them back to the arena.
  const cageHeight = 7
  const cageHalf = 2.05
  const cageWallY = 0.15 + cageHeight / 2
  const cageWalls = [
    { pos: Vector3.create(0, cageWallY, -cageHalf), scale: Vector3.create(4.4, cageHeight, 0.25) },
    { pos: Vector3.create(0, cageWallY, cageHalf), scale: Vector3.create(4.4, cageHeight, 0.25) },
    { pos: Vector3.create(-cageHalf, cageWallY, 0), scale: Vector3.create(0.25, cageHeight, 4.4) },
    { pos: Vector3.create(cageHalf, cageWallY, 0), scale: Vector3.create(0.25, cageHeight, 4.4) }
  ]
  for (const wall of cageWalls) {
    const entity = engine.addEntity()
    Transform.create(entity, { parent: limboRoot, position: wall.pos, scale: wall.scale })
    MeshCollider.setBox(entity, ColliderLayer.CL_PHYSICS)
  }
  const cageCeiling = engine.addEntity()
  Transform.create(cageCeiling, {
    parent: limboRoot,
    position: Vector3.create(0, 0.15 + cageHeight, 0),
    scale: Vector3.create(4.4, 0.25, 4.4)
  })
  MeshCollider.setBox(cageCeiling, ColliderLayer.CL_PHYSICS)

  return { bossRoot, shieldPivot, turrets }
}

export const RADIAL_SCALE = 2.0

export const ARENA_CENTER = PLATFORM_CENTER
export const BOSS_POS = BOSS_POSITION
export const LIMBO_POS = LIMBO_POSITION