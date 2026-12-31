import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearRecap, readRecap, recapLimit, recapSteps, saveRecap } from '../clients/webclient/src/recap.ts'

test('a recap belongs to one call and has one step per line', () => {
  saveRecap('a', 'Go to hall D\n\n  Turn left \n')
  assert.deepEqual(recapSteps(readRecap('a')), ['Go to hall D', 'Turn left'])
  assert.equal(readRecap('b'), '')
  assert.deepEqual(recapSteps(' \n '), [])
  saveRecap('a', 'x'.repeat(recapLimit + 1))
  assert.equal(readRecap('a').length, recapLimit)
  clearRecap()
  assert.equal(readRecap('a'), '')
})
