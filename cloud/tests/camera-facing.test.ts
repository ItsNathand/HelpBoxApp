import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraFacing, cameraOptions, canChangeFacing, oppositeFacing } from '../clients/webclient/src/call/camera-facing.ts'

function cameras(...labels: string[]) {
  return cameraOptions(labels.map((label, index) => ({ kind: 'videoinput', deviceId: String(index), label })))
}

test('flip alternates front and back regardless of rear lens count', () => {
  const devices = cameras('Front Camera', 'Back wide', 'Back telephoto', 'Back ultra wide')
  assert.ok(canChangeFacing(devices))
  assert.deepEqual([...devices.values()].map(oppositeFacing), ['environment', 'user', 'user', 'user'])
  assert.equal(cameraFacing('Back', 'user'), 'user')
})

test('flip stays disabled for a single camera or multiple lenses on one side', () => {
  assert.equal(canChangeFacing(cameras('Camera')), false)
  assert.equal(canChangeFacing(cameras('Caméra arrière', 'Rear wide', 'Back Camera')), false)
  assert.ok(canChangeFacing(cameras('Caméra avant', 'Caméra arrière')))
  assert.ok(canChangeFacing(cameras('0', '1')))
})
