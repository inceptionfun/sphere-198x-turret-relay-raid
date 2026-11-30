import test from 'node:test'
import assert from 'node:assert/strict'
import { applyBossDamage } from '../../src/gameplay/bossHealth.ts'

test('T006 boss damage reduces hp', () => {
  assert.deepEqual(applyBossDamage(1000, 200), { hp: 800, defeatedNow: false })
})

test('T007 lethal damage reports defeat', () => {
  assert.deepEqual(applyBossDamage(10, 20), { hp: 0, defeatedNow: true })
})

test('T008 repeated lethal damage is not a new defeat', () => {
  assert.deepEqual(applyBossDamage(0, 50), { hp: 0, defeatedNow: false })
})

test('negative or zero damage is ignored', () => {
  assert.deepEqual(applyBossDamage(100, 0), { hp: 100, defeatedNow: false })
  assert.deepEqual(applyBossDamage(100, -5), { hp: 100, defeatedNow: false })
})