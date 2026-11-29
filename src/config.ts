import { Vector3 } from '@dcl/sdk/math'

// Orbital defense platform, 2x2 parcels (32m x 32m), deck top at Y = 2.
// Ring deck GLB is scaled by RADIAL_SCALE = 2 in orbitalArena.ts.
export const PLATFORM_CENTER = Vector3.create(16, 2, 16)
export const PLATFORM_SIZE = Vector3.create(31.2, 1, 31.2)

export const BOSS_POSITION = Vector3.create(16, 7.6, 16)
export const BOSS_RADIUS = 3.0

export const SPAWN_POSITION = Vector3.create(18.5, 2.2, 6.5)
export const LIMBO_POSITION = Vector3.create(3.6, 15, 3.2)

export type TurretKind = 'flak' | 'kinetic' | 'emp' | 'plasma' | 'railgun'

export interface TurretDef {
  id: string
  kind: TurretKind
  position: Vector3
  color: string
}

export const TurretDefs: TurretDef[] = [
  { id: 'FLAK_SOUTH', kind: 'flak', position: Vector3.create(16, 2, 4.4), color: '#00ff44' },
  { id: 'KINETIC_SW', kind: 'kinetic', position: Vector3.create(7.8, 2, 7.8), color: '#ffee00' },
  { id: 'EMP_WEST', kind: 'emp', position: Vector3.create(4.4, 2, 16), color: '#00e5ff' },
  { id: 'PLASMA_NW', kind: 'plasma', position: Vector3.create(7.8, 2, 24.2), color: '#ff8800' },
  { id: 'RAILGUN_NORTH', kind: 'railgun', position: Vector3.create(16, 2, 27.6), color: '#cc44ff' },
  { id: 'PLASMA_NE', kind: 'plasma', position: Vector3.create(24.2, 2, 24.2), color: '#ff8800' },
  { id: 'EMP_EAST', kind: 'emp', position: Vector3.create(27.6, 2, 16), color: '#00e5ff' },
  { id: 'KINETIC_SE', kind: 'kinetic', position: Vector3.create(24.2, 2, 7.8), color: '#ffee00' }
]

export const SceneLayout = {
  platformCenter: PLATFORM_CENTER,
  platformSize: PLATFORM_SIZE,
  bossPosition: BOSS_POSITION,
  spawnPosition: SPAWN_POSITION,
  limboTowerPosition: LIMBO_POSITION
}

/**
 * Hard combat-zone bounds for the ring deck. The player is teleported back to
 * the nearest safe point if they try to leave the arena during a running match.
 */
export const COMBAT_ZONE = {
  outerRadius: 15.45,
  safeOuterRadius: 15.0,
  teleportY: 2.2,
  correctionCooldownMs: 350
} as const
export interface TuningConfig {
  sessionDurationSeconds: number
  timerSpeed: number
  bossHp: number
  turretHeatRatePerSec: number
  turretCoolRatePerSec: number
  turretOverheatVentSeconds: number
  turretDamageScaleJip: number
  shieldArcDegrees: number
  shieldRotationDegPerSec: number
  mortarIntervalSeconds: number
  mortarWarningSeconds: number
  mortarDamage: number
  phase2HpPercent: number
  phase3HpPercent: number
  limboSeconds: number
  flakAoeRadius: number
  railCritMultiplier: number
  laserDamage: number
  droneWaveIntervalSeconds: number
}

export const defaultTuning: TuningConfig = {
  sessionDurationSeconds: 300,
  timerSpeed: 1,
  bossHp: 6000,
  turretHeatRatePerSec: 100 / 4.5,
  turretCoolRatePerSec: 18,
  turretOverheatVentSeconds: 6,
  turretDamageScaleJip: 0.6,
  shieldArcDegrees: 120,
  shieldRotationDegPerSec: 35,
  mortarIntervalSeconds: 5,
  mortarWarningSeconds: 2.2,
  mortarDamage: 25,
  phase2HpPercent: 0.65,
  phase3HpPercent: 0.3,
  limboSeconds: 60,
  flakAoeRadius: 4,
  railCritMultiplier: 2.5,
  laserDamage: 30,
  droneWaveIntervalSeconds: 8
}

export const tuning: TuningConfig = { ...defaultTuning }

export function getDamageScale(playerCount: number): number {
  const n = Math.max(1, playerCount)
  return 1 / (1 + tuning.turretDamageScaleJip * (n - 1))
}