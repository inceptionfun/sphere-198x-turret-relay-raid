import { Vector3 } from '@dcl/sdk/math'

// Orbital defense platform: 15m x 24m, centered at (8, 1, 15). Top surface sits at Y = 1.
export const PLATFORM_CENTER = Vector3.create(8, 1, 15)
export const PLATFORM_SIZE = Vector3.create(15, 1, 24)

export const BOSS_POSITION = Vector3.create(8, 6.5, 20)
export const BOSS_RADIUS = 3.0

export const SPAWN_POSITION = Vector3.create(8, 1.2, 8.5)
export const LIMBO_POSITION = Vector3.create(8, 14.5, 4)

export type TurretKind = 'flak' | 'kinetic' | 'emp' | 'plasma' | 'railgun'

export interface TurretDef {
  id: string
  kind: TurretKind
  position: Vector3
  color: string
}

export const TurretDefs: TurretDef[] = [
  { id: 'EMP_WEST', kind: 'emp', position: Vector3.create(2, 2, 18), color: '#00e5ff' },
  { id: 'EMP_EAST', kind: 'emp', position: Vector3.create(14, 2, 18), color: '#00e5ff' },
  { id: 'PLASMA_WEST', kind: 'plasma', position: Vector3.create(2.5, 2, 13), color: '#ff8800' },
  { id: 'PLASMA_EAST', kind: 'plasma', position: Vector3.create(13.5, 2, 13), color: '#ff8800' },
  { id: 'KINETIC_SW', kind: 'kinetic', position: Vector3.create(5, 2, 9.5), color: '#ffee00' },
  { id: 'KINETIC_SE', kind: 'kinetic', position: Vector3.create(11, 2, 9.5), color: '#ffee00' },
  { id: 'FLAK_SOUTH', kind: 'flak', position: Vector3.create(8, 2, 8.5), color: '#00ff44' },
  { id: 'RAILGUN_NORTH', kind: 'railgun', position: Vector3.create(8, 2, 27.5), color: '#cc44ff' }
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