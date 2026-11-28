import { Vector3 } from '@dcl/sdk/math'

export const RING_CENTER = Vector3.create(8, 2, 16)
export const RING_INNER_RADIUS = 4.6
export const RING_OUTER_RADIUS = 7.8
export const TURRET_RING_RADIUS = 5.8

export const SceneLayout = {
  ringCenter: RING_CENTER,
  innerRadius: RING_INNER_RADIUS,
  outerRadius: RING_OUTER_RADIUS,
  turretRingRadius: TURRET_RING_RADIUS,
  spawnPosition: Vector3.create(8, 2.2, 9.2),
  bossPosition: Vector3.create(8, 5.8, 16),
  shieldPosition: Vector3.create(8, 5.8, 16),
  limboTowerPosition: Vector3.create(1.8, 11.5, 9.5),
  consoleWest: Vector3.create(1.5, 2, 13.5),
  consoleEast: Vector3.create(14.5, 2, 18.5)
}

export type TurretKind = 'flak' | 'kinetic' | 'emp' | 'plasma' | 'railgun'

export interface TurretDef {
  id: string
  kind: TurretKind
  position: Vector3
  rotationDeg: number
  color: string
}

function ringTurretPosition(index: number): Vector3 {
  const angleDeg = index * 45
  const rad = (angleDeg * Math.PI) / 180
  const x = RING_CENTER.x + Math.sin(rad) * TURRET_RING_RADIUS
  const z = RING_CENTER.z - Math.cos(rad) * TURRET_RING_RADIUS
  return Vector3.create(x, 2, z)
}

export const TurretDefs: TurretDef[] = [
  { id: 'TURRET_01_FLAK_S', kind: 'flak', position: ringTurretPosition(0), rotationDeg: 0, color: '#00ff44' },
  { id: 'TURRET_02_KINETIC_SW', kind: 'kinetic', position: ringTurretPosition(1), rotationDeg: 45, color: '#ffee00' },
  { id: 'TURRET_03_EMP_W', kind: 'emp', position: ringTurretPosition(2), rotationDeg: 90, color: '#00ffff' },
  { id: 'TURRET_04_PLASMA_NW', kind: 'plasma', position: ringTurretPosition(3), rotationDeg: 135, color: '#ff8800' },
  { id: 'TURRET_05_RAILGUN_N', kind: 'railgun', position: ringTurretPosition(4), rotationDeg: 180, color: '#cc44ff' },
  { id: 'TURRET_06_PLASMA_NE', kind: 'plasma', position: ringTurretPosition(5), rotationDeg: 225, color: '#ff8800' },
  { id: 'TURRET_07_EMP_E', kind: 'emp', position: ringTurretPosition(6), rotationDeg: 270, color: '#00ffff' },
  { id: 'TURRET_08_KINETIC_SE', kind: 'kinetic', position: ringTurretPosition(7), rotationDeg: 315, color: '#ffee00' }
]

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
  railCritMultiplier: 2.5
}

export const tuning: TuningConfig = { ...defaultTuning }

export function getDamageScale(playerCount: number): number {
  const n = Math.max(1, playerCount)
  return 1 / (1 + tuning.turretDamageScaleJip * (n - 1))
}
