import { Vector3 } from '@dcl/sdk/math'
import { getCoopDamageMultiplier } from './gameplay/coopScaling'

// Orbital defense platform, 2x2 parcels (32m x 32m), deck top at Y = 2.
// Ring deck GLB is scaled by RADIAL_SCALE = 2 in orbitalArena.ts.
export const PLATFORM_CENTER = Vector3.create(16, 2, 16)
export const PLATFORM_SIZE = Vector3.create(31.2, 1, 31.2)

export const BOSS_POSITION = Vector3.create(16, 7.6, 16)
export const BOSS_RADIUS = 3.0

export const SPAWN_POSITION = Vector3.create(26.2, 2.2, 19.1)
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

/**
 * Single source of tunable gameplay values. Existing `tuning` remains as a
 * compatibility projection so gameplay systems do not need a risky rename.
 */
export const GAME_CONFIG = {
  match: {
    durationSeconds: 300,
    timerSpeed: 1,
    limboSeconds: 60
  },
  turret: {
    maxHeat: 100,
    heatRatePerSecond: 100 / 4.5,
    coolRatePerSecond: 18,
    overheatSeconds: 6,
    cooldownSeconds: {
      kinetic: 0.18,
      railgun: 2.0,
      default: 0.55
    },
    damage: {
      plasma: 90,
      kinetic: 32,
      railgunBase: 120,
      default: 45
    }
  },
  boss: {
    maxHealth: 6000,
    phaseTwoThreshold: 0.65,
    phaseThreeThreshold: 0.3,
    shieldArcDegrees: 120,
    shieldRotationDegPerSec: 35
  },
  player: {
    maxHealth: 100
  },
  combat: {
    jipDamageScale: 0.6,
    railCritMultiplier: 2.5,
    flakAoeRadius: 4
  },
  hazards: {
    mortarIntervalSeconds: 5,
    mortarWarningSeconds: 2.2,
    mortarDamage: 25,
    mortarSplashRadius: 3,
    laserDamage: 30,
    laserWidth: 15,
    laserThickness: 0.6,
    laserDamagePadding: 1.0,
    laserSweepDurationMs: 2000,
    laserCooldownMs: 8000,
    laserSweepDistance: 22,
    laserTickMs: 500,
    droneWaveIntervalSeconds: 8
  }
} as const

export function getTurretCooldownSeconds(kind: TurretKind): number {
  if (kind === 'kinetic') return GAME_CONFIG.turret.cooldownSeconds.kinetic
  if (kind === 'railgun') return GAME_CONFIG.turret.cooldownSeconds.railgun
  return GAME_CONFIG.turret.cooldownSeconds.default
}

export function getTurretDamage(kind: TurretKind): number {
  switch (kind) {
    case 'plasma':
      return GAME_CONFIG.turret.damage.plasma
    case 'kinetic':
      return GAME_CONFIG.turret.damage.kinetic
    case 'railgun':
      return GAME_CONFIG.turret.damage.railgunBase * GAME_CONFIG.combat.railCritMultiplier
    default:
      return GAME_CONFIG.turret.damage.default
  }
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
  mortarSplashRadius: number
  phase2HpPercent: number
  phase3HpPercent: number
  limboSeconds: number
  flakAoeRadius: number
  railCritMultiplier: number
  laserDamage: number
  laserWidth: number
  laserThickness: number
  laserDamagePadding: number
  laserSweepDurationMs: number
  laserCooldownMs: number
  laserSweepDistance: number
  laserTickMs: number
  droneWaveIntervalSeconds: number
}

export const defaultTuning: TuningConfig = {
  sessionDurationSeconds: GAME_CONFIG.match.durationSeconds,
  timerSpeed: GAME_CONFIG.match.timerSpeed,
  bossHp: GAME_CONFIG.boss.maxHealth,
  turretHeatRatePerSec: GAME_CONFIG.turret.heatRatePerSecond,
  turretCoolRatePerSec: GAME_CONFIG.turret.coolRatePerSecond,
  turretOverheatVentSeconds: GAME_CONFIG.turret.overheatSeconds,
  turretDamageScaleJip: GAME_CONFIG.combat.jipDamageScale,
  shieldArcDegrees: GAME_CONFIG.boss.shieldArcDegrees,
  shieldRotationDegPerSec: GAME_CONFIG.boss.shieldRotationDegPerSec,
  mortarIntervalSeconds: GAME_CONFIG.hazards.mortarIntervalSeconds,
  mortarWarningSeconds: GAME_CONFIG.hazards.mortarWarningSeconds,
  mortarDamage: GAME_CONFIG.hazards.mortarDamage,
  mortarSplashRadius: GAME_CONFIG.hazards.mortarSplashRadius,
  phase2HpPercent: GAME_CONFIG.boss.phaseTwoThreshold,
  phase3HpPercent: GAME_CONFIG.boss.phaseThreeThreshold,
  limboSeconds: GAME_CONFIG.match.limboSeconds,
  flakAoeRadius: GAME_CONFIG.combat.flakAoeRadius,
  railCritMultiplier: GAME_CONFIG.combat.railCritMultiplier,
  laserDamage: GAME_CONFIG.hazards.laserDamage,
  laserWidth: GAME_CONFIG.hazards.laserWidth,
  laserThickness: GAME_CONFIG.hazards.laserThickness,
  laserDamagePadding: GAME_CONFIG.hazards.laserDamagePadding,
  laserSweepDurationMs: GAME_CONFIG.hazards.laserSweepDurationMs,
  laserCooldownMs: GAME_CONFIG.hazards.laserCooldownMs,
  laserSweepDistance: GAME_CONFIG.hazards.laserSweepDistance,
  laserTickMs: GAME_CONFIG.hazards.laserTickMs,
  droneWaveIntervalSeconds: GAME_CONFIG.hazards.droneWaveIntervalSeconds
}

export const tuning: TuningConfig = { ...defaultTuning }

export function getDamageScale(playerCount: number): number {
  return getCoopDamageMultiplier(playerCount, tuning.turretDamageScaleJip)
}