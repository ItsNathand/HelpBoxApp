import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxApiError, createBoxCall } from '../clients/boxclient/src/index.ts'

test('box client makes one simple call request', async () => {
  let request: Request | undefined
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    request = input instanceof Request ? input : new Request(input, init)
    return Response.json({ id: '123', url: 'wss://calls.example', token: 'token' }, { status: 201 })
  }) as typeof fetch

  const call = await createBoxCall('https://box.demo.helpbox.live/', fetchImpl)
  assert.equal(request?.url, 'https://box.demo.helpbox.live/calls')
  assert.equal(request?.method, 'POST')
  assert.deepEqual(call, { id: '123', url: 'wss://calls.example', token: 'token' })
})

test('box client reports unavailable responses', async () => {
  const fetchImpl = (async () => Response.json({ error: 'unavailable' }, { status: 503 })) as typeof fetch
  await assert.rejects(
    () => createBoxCall('https://box.demo.helpbox.live', fetchImpl),
    (error: unknown) => error instanceof BoxApiError
      && error.status === 503
      && error.code === 'unavailable',
  )
})
