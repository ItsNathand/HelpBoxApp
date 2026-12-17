import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scheduleWaitingAdRotation } from '../webclient/src/call/waiting-ads.ts'

test('waiting ads rotate every seven seconds and stop after cleanup', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let rotations = 0
  const stop = scheduleWaitingAdRotation(() => rotations++, 8)

  t.mock.timers.tick(6_999)
  assert.equal(rotations, 0)
  t.mock.timers.tick(1)
  assert.equal(rotations, 1)

  stop()
  t.mock.timers.tick(14_000)
  assert.equal(rotations, 1)
})

test('waiting ads do not schedule rotation when fewer than two are configured', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let rotations = 0
  const stop = scheduleWaitingAdRotation(() => rotations++, 1)

  t.mock.timers.tick(14_000)
  stop()
  assert.equal(rotations, 0)
})
