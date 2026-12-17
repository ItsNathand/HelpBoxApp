import assert from 'node:assert/strict'
import { test } from 'node:test'

test('box API redirects browsers and creates a client call through the demo token API', async context => {
  const { default: box } = await import('../integrations/demo/box-worker.ts')
  let tokenRequest: Request | undefined
  context.mock.method(globalThis, 'fetch', async (request: Request) => {
    tokenRequest = request
    return Response.json({
      room_name: 'helpbox-demo-call-id',
      server_url: 'wss://calls.example',
      participant_token: 'signed-token',
    }, { status: 201 })
  })

  const browser = await box.fetch(new Request('https://box.demo.helpbox.live/calls'))
  assert.equal(browser.status, 302)
  assert.equal(browser.headers.get('Location'), 'https://demo.helpbox.live/')
  const response = await box.fetch(new Request('https://box.demo.helpbox.live/calls', {
    method: 'POST',
    body: JSON.stringify({ role: 'agent', room_name: 'untrusted' }),
  }))
  assert.equal(response.status, 201)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), {
    id: 'call-id',
    url: 'wss://calls.example',
    token: 'signed-token',
  })
  assert.equal(tokenRequest?.url, 'https://demo.helpbox.live/token')
  assert.deepEqual(await tokenRequest?.json(), { role: 'client', participant_name: 'HelpBox' })
  assert.equal(tokenRequest?.headers.get('Content-Type'), 'application/json')
})
