import { Vector3 } from '@dcl/sdk/math'

// Orbital defense platform, 8x8 parcels (128m x 128m), deck top at Y = 2.
// Ring deck GLB is scaled by RADIAL_SCALE = 2 in orbitalArena.ts.
export const PLATFORM_CENTER = Vector3.create(64, 2, 64)
export const PLATFORM_SIZE = Vector3.create(31.2, 1, 31.2)

export const BOSS_POSITION = Vector3.create(64, 7.6, 64)
export const BOSS_RADIUS = 3.0

export const SPAWN_POSITION = Vector3.create(64, 2.2, 54)
export const LIMBO_POSITION = Vector3.create(51.6, 15, 51.2)

export type TurretKind = 'flak' | 'kinetic' | 'emp' | 'plasma' | 'railgun'

export interface TurretDef {
  id: string
  kind: TurretKind
  position: Vector3
  color: string
}

export const TurretDefs: TurretDef[] = [
  { id: 'FLAK_SOUTH', kind: 'flak', position: Vector3.create(64, 2, 52.4), color: '#00ff44' },
  { id: 'KINETIC_SW', kind: 'kinetic', position: Vector3.create(55.8, 2, 55.8), color: '#ffee00' },
  { id: 'EMP_WEST', kind: 'emp', position: Vector3.create(52.4, 2, 64), color: '#00e5ff' },
  { id: 'PLASMA_NW', kind: 'plasma', position: Vector3.create(55.8, 2, 72.2), color: '#ff8800' },
  { id: 'RAILGUN_NORTH', kind: 'railgun', position: Vector3.create(64, 2, 75.6), color: '#cc44ff' },
  { id: 'PLASMA_NE', kind: 'plasma', position: Vector3.create(72.2, 2, 72.2), color: '#ff8800' },
  { id: 'EMP_EAST', kind: 'emp', position: Vector3.create(75.6, 2, 64), color: '#00e5ff' },
  { id: 'KINETIC_SE', kind: 'kinetic', position: Vector3.create(72.2, 2, 55.8), color: '#ffee00' }
]

export const SceneLayout = {
  platformCenter: PLATFORM_CENTER,
  platformSize: PLATFORM_SIZE,
  bossPosition: BOSS_POSITION,
  spawnPosition: SPAWN_POSITION,
  limboTowerPosition: LIMBO_POSITION
}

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