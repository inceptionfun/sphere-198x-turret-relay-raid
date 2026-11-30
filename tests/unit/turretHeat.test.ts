import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TurretState,
  canTurretFire,
  updateTurretRuntime
} from '../../src/gameplay/turretRuntime.ts'
import type { TurretRuntimeCore, TurretHeatConfig } from '../../src/gameplay/turretRuntime.ts'

const config: TurretHeatConfig = {
  maxHeat: 100,
  heatRatePerSecond: 10,
  coolRatePerSecond: 10,
  overheatSeconds: 6
}

function createTurret(overrides: Partial<TurretRuntimeCore> = {}): TurretRuntimeCore {
  return {
    state: TurretState.READY,
    heat: 0,
    overheated: false,
    overheatUntil: 0,
    isActive: true,
    isFiring: false,
    cooldownRemaining: 0,
    ...overrides
  }
}

test('T001 heat accumulates while firing', () => {
  const turret = createTurret({ isFiring: true })
  updateTurretRuntime(turret, 1, 1000, config)
  assert.equal(turret.heat, 10)
})

test('T002 passive cooling reduces heat', () => {
  const turret = createTurret({ heat: 50 })
  updateTurretRuntime(turret, 2, 1000, config)
  assert.equal(turret.heat, 30)
})

test('T003 overheat blocks firing', () => {
  const turret = createTurret({ heat: 95, isFiring: true })
  const result = updateTurretRuntime(turret, 1, 1000, config)
  assert.equal(result.overheatedNow, true)
  assert.equal(turret.overheated, true)
  assert.equal(canTurretFire(turret), false)
})

test('T004 overheated turret recovers after timer', () => {
  const turret = createTurret({
    state: TurretState.OVERHEATED,
    heat: 100,
    overheated: true,
    overheatUntil: 2000
  })
  const result = updateTurretRuntime(turret, 0.1, 2001, config)
  assert.equal(result.recovered, true)
  assert.equal(turret.overheated, false)
  assert.equal(turret.heat, 0)
  assert.equal(turret.state, TurretState.READY)
})

test('T005 turret heat states are independent', () => {
  const a = createTurret({ isFiring: true })
  const b = createTurret()
  updateTurretRuntime(a, 1, 1000, config)
  updateTurretRuntime(b, 1, 1000, config)
  assert.equal(a.heat, 10)
  assert.equal(b.heat, 0)
})

test('T012 heat is frame-rate independent', () => {
  const at30 = createTurret({ isFiring: true })
  const at60 = createTurret({ isFiring: true })
  for (let i = 0; i < 60; i++) updateTurretRuntime(at30, 1 / 30, i * 1000, config)
  for (let i = 0; i < 120; i++) updateTurretRuntime(at60, 1 / 60, i * 1000, config)
  assert.ok(Math.abs(at30.heat - at60.heat) < 0.001)
})

test('large delta clamps heat into valid range', () => {
  const hot = createTurret({ heat: 99, isFiring: true })
  const cold = createTurret({ heat: 1 })
  updateTurretRuntime(hot, 100, 1000, config)
  updateTurretRuntime(cold, 100, 1000, config)
  assert.equal(hot.heat, 100)
  assert.equal(cold.heat, 0)
})