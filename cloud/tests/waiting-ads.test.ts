import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scheduleWaitingAdRotation } from '../clients/webclient/src/call/waiting-ads.ts'

test('waiting ads rotate every ten seconds and stop after cleanup', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let rotations = 0
  const stop = scheduleWaitingAdRotation(() => rotations++, 3)

  t.mock.timers.tick(9_999)
  assert.equal(rotations, 0)
  t.mock.timers.tick(1)
  assert.equal(rotations, 1)

  t.mock.timers.tick(80_000)
  assert.equal(rotations, 9)

  stop()
  t.mock.timers.tick(20_000)
  assert.equal(rotations, 9)
})

test('waiting ads do not schedule rotation when fewer than two are configured', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let rotations = 0
  const stop = scheduleWaitingAdRotation(() => rotations++, 1)

  t.mock.timers.tick(20_000)
  stop()
  assert.equal(rotations, 0)
})
