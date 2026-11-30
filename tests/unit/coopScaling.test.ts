import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getBossAttackIntervalScale,
  getBossEffectiveHpScale,
  getCoopDamageMultiplier,
  getScaledBossMaxHp
} from '../../src/gameplay/coopScaling.ts'

test('solo player uses base damage and boss HP', () => {
  assert.equal(getCoopDamageMultiplier(1), 1)
  assert.equal(getBossEffectiveHpScale(1), 1)
  assert.equal(getScaledBossMaxHp(6000, 1), 6000)
})

test('two players scale damage, attack cadence and boss HP', () => {
  assert.equal(getCoopDamageMultiplier(2), 0.625)
  assert.equal(getBossAttackIntervalScale(2), 0.92)
  assert.equal(getBossEffectiveHpScale(2), 1.6)
  assert.equal(getScaledBossMaxHp(6000, 2), 9600)
})

test('four players clamp attack cadence at 0.72', () => {
  assert.equal(getCoopDamageMultiplier(4), 0.35714285714285715)
  assert.equal(getBossAttackIntervalScale(4), 0.76)
  assert.equal(getScaledBossMaxHp(6000, 4), 16800)
  assert.equal(getBossAttackIntervalScale(8), 0.72)
})

test('player count is clamped to at least one', () => {
  assert.equal(getCoopDamageMultiplier(0), 1)
  assert.equal(getBossEffectiveHpScale(-3), 1)
})