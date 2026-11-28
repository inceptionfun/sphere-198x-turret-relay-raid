import { Vector3 } from '@dcl/sdk/math'

export const SceneLayout = {
  deckPosition: Vector3.create(8, 1, 15),
  deckSize: Vector3.create(15, 0.5, 24),
  bossPosition: Vector3.create(8, 6.5, 20),
  limboPosition: Vector3.create(8, 14.5, 4),
  limboCameraTarget: Vector3.create(8, 6.5, 20),
  spawnPosition: Vector3.create(8, 2, 8)
}

export type TurretKind = 'cyan' | 'orange' | 'yellow' | 'green' | 'violet'

export interface TurretDef {
  id: string
  kind: TurretKind
  position: Vector3
  color: string
}

export const TurretDefs: TurretDef[] = [
  { id: 'EMP_W', kind: 'cyan', position: Vector3.create(2, 2, 18), color: '#00ffff' },
  { id: 'EMP_E', kind: 'cyan', position: Vector3.create(14, 2, 18), color: '#00ffff' },
  { id: 'PLASMA_W', kind: 'orange', position: Vector3.create(2.5, 2, 13), color: '#ff8800' },
  { id: 'PLASMA_E', kind: 'orange', position: Vector3.create(13.5, 2, 13), color: '#ff8800' },
  { id: 'KINETIC_SW', kind: 'yellow', position: Vector3.create(5, 2, 9.5), color: '#ffee00' },
  { id: 'KINETIC_SE', kind: 'yellow', position: Vector3.create(11, 2, 9.5), color: '#ffee00' },
  { id: 'FLAK_S', kind: 'green', position: Vector3.create(8, 2, 8.5), color: '#00ff44' },
  { id: 'RAIL_N', kind: 'violet', position: Vector3.create(8, 2, 27.5), color: '#cc44ff' }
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
