/**
 * Pure turret runtime state and heat math. This module intentionally has no
 * Decentraland imports so it can be unit-tested without an ECS or GLB.
 */
export const TurretState = {
  INACTIVE: 'inactive',
  READY: 'ready',
  FIRING: 'firing',
  COOLING: 'cooling',
  OVERHEATED: 'overheated',
  DISABLED: 'disabled'
} as const

export type TurretState = (typeof TurretState)[keyof typeof TurretState]

export interface TurretHeatConfig {
  maxHeat: number
  heatRatePerSecond: number
  coolRatePerSecond: number
  overheatSeconds: number
}

export interface TurretRuntimeCore {
  state: TurretState
  heat: number
  overheated: boolean
  overheatUntil: number
  isActive: boolean
  isFiring: boolean
  cooldownRemaining: number
}

export interface TurretRuntimeUpdateResult {
  overheatedNow: boolean
  recovered: boolean
}

export function activateTurretRuntime(turret: TurretRuntimeCore): void {
  turret.isActive = true
  if (turret.state === TurretState.OVERHEATED || turret.state === TurretState.DISABLED) return
  turret.state = TurretState.READY
}

export function deactivateTurretRuntime(turret: TurretRuntimeCore): void {
  turret.isActive = false
  turret.isFiring = false
  if (turret.state !== TurretState.OVERHEATED && turret.state !== TurretState.DISABLED) {
    turret.state = TurretState.INACTIVE
  }
}

export function setTurretFiringIntent(turret: TurretRuntimeCore, firing: boolean): void {
  if (!firing) {
    stopTurretFiring(turret)
    return
  }
  if (!turret.isActive || turret.overheated || turret.state === TurretState.DISABLED) return
  turret.isFiring = true
  turret.state = TurretState.FIRING
}

export function stopTurretFiring(turret: TurretRuntimeCore): void {
  turret.isFiring = false
  if (turret.state === TurretState.FIRING) {
    turret.state = turret.heat > 0 ? TurretState.COOLING : TurretState.READY
  }
}

export function markTurretFired(turret: TurretRuntimeCore, cooldownSeconds: number): void {
  turret.cooldownRemaining = Math.max(0, cooldownSeconds)
  turret.state = TurretState.FIRING
}

export function canTurretFire(turret: TurretRuntimeCore): boolean {
  return (
    turret.isActive &&
    !turret.overheated &&
    turret.state !== TurretState.OVERHEATED &&
    turret.state !== TurretState.DISABLED &&
    turret.cooldownRemaining <= 0
  )
}

export function updateTurretRuntime(
  turret: TurretRuntimeCore,
  deltaSeconds: number,
  nowMs: number,
  config: TurretHeatConfig
): TurretRuntimeUpdateResult {
  const dt = Math.max(0, deltaSeconds)
  turret.cooldownRemaining = Math.max(0, turret.cooldownRemaining - dt)

  if (turret.state === TurretState.OVERHEATED) {
    if (nowMs >= turret.overheatUntil) {
      turret.heat = 0
      turret.overheated = false
      turret.overheatUntil = 0
      turret.isFiring = false
      turret.state = turret.isActive ? TurretState.READY : TurretState.INACTIVE
      return { overheatedNow: false, recovered: true }
    }
    return { overheatedNow: false, recovered: false }
  }

  if (!turret.isActive) {
    turret.isFiring = false
    turret.heat = clampHeat(turret.heat - config.coolRatePerSecond * dt, config.maxHeat)
    turret.state = TurretState.INACTIVE
    return { overheatedNow: false, recovered: false }
  }

  if (turret.isFiring) {
    turret.heat = clampHeat(turret.heat + config.heatRatePerSecond * dt, config.maxHeat)
    turret.state = TurretState.FIRING
    if (turret.heat >= config.maxHeat) {
      turret.overheated = true
      turret.isFiring = false
      turret.overheatUntil = nowMs + config.overheatSeconds * 1000
      turret.state = TurretState.OVERHEATED
      return { overheatedNow: true, recovered: false }
    }
    return { overheatedNow: false, recovered: false }
  }

  turret.heat = clampHeat(turret.heat - config.coolRatePerSecond * dt, config.maxHeat)
  turret.state = turret.heat > 0 ? TurretState.COOLING : TurretState.READY
  return { overheatedNow: false, recovered: false }
}

function clampHeat(value: number, maxHeat: number): number {
  return Math.max(0, Math.min(maxHeat, value))
}