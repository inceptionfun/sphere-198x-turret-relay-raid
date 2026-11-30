import test from 'node:test'
import assert from 'node:assert/strict'
import { canEndMatch, canStartMatch, isScheduledCallbackCurrent } from '../../src/gameplay/matchLifecycle.ts'

test('only a running match can end', () => {
  assert.equal(canEndMatch('running'), true)
  assert.equal(canEndMatch('victory'), false)
  assert.equal(canEndMatch('defeat'), false)
})

test('only terminal or idle states can start a new match', () => {
  assert.equal(canStartMatch('idle'), true)
  assert.equal(canStartMatch('victory'), true)
  assert.equal(canStartMatch('running'), false)
})

test('T010 stale callback from an old match is rejected', () => {
  assert.equal(isScheduledCallbackCurrent(1, 2, 'running'), false)
})

test('callback from current running match is accepted', () => {
  assert.equal(isScheduledCallbackCurrent(5, 5, 'running'), true)
  assert.equal(isScheduledCallbackCurrent(5, 5, 'victory'), false)
})