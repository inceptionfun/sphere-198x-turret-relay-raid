import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TurretState,
  activateTurretRuntime,
  canTurretFire,
  deactivateTurretRuntime,
  markTurretFired,
  setTurretFiringIntent,
  stopTurretFiring
} from '../../src/gameplay/turretRuntime.ts'
import type { TurretRuntimeCore } from '../../src/gameplay/turretRuntime.ts'

function createTurret(): TurretRuntimeCore {
  return {
    state: TurretState.INACTIVE,
    heat: 0,
    overheated: false,
    overheatUntil: 0,
    isActive: false,
    isFiring: false,
    cooldownRemaining: 0
  }
}

test('inactive turret cannot fire', () => {
  const turret = createTurret()
  assert.equal(canTurretFire(turret), false)
})

test('activation moves turret to ready', () => {
  const turret = createTurret()
  activateTurretRuntime(turret)
  assert.equal(turret.isActive, true)
  assert.equal(turret.state, TurretState.READY)
  assert.equal(canTurretFire(turret), true)
})

test('firing and release transition correctly', () => {
  const turret = createTurret()
  activateTurretRuntime(turret)
  setTurretFiringIntent(turret, true)
  assert.equal(turret.state, TurretState.FIRING)
  stopTurretFiring(turret)
  assert.equal(turret.state, TurretState.READY)
})

test('cooldown blocks firing until elapsed', () => {
  const turret = createTurret()
  activateTurretRuntime(turret)
  markTurretFired(turret, 0.5)
  assert.equal(canTurretFire(turret), false)
})

test('deactivation returns turret to inactive', () => {
  const turret = createTurret()
  activateTurretRuntime(turret)
  deactivateTurretRuntime(turret)
  assert.equal(turret.state, TurretState.INACTIVE)
  assert.equal(turret.isActive, false)
  assert.equal(canTurretFire(turret), false)
})