import { RoomServiceClient } from 'livekit-server-sdk'
import assert from 'node:assert/strict'
import { test } from 'node:test'

test('box API redirects browsers and creates sessions in the demo worker', async context => {
  context.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const writes = context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  const env = {
    SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test',
    LIVEKIT_URL: 'wss://calls.example',
    LIVEKIT_API_KEY: 'test',
    LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long',
    AGENT_URL: 'https://staff.demo.helpbox.live',
    ASSETS: { fetch: async (request: Request) => {
      if (new URL(request.url).pathname === '/client/') return new Response('web interface')
      throw Error('unexpected asset')
    } },
  }
  const request = (path: string, method: string) => demo.fetch(new Request('https://box.demo.helpbox.live' + path, {
    method,
    body: method === 'POST' ? JSON.stringify({ role: 'agent', room_name: 'untrusted' }) : undefined,
  }), env, {} as ExecutionContext)
  const homepage = await demo.fetch(new Request('https://demo.helpbox.live/'), env, {} as ExecutionContext)
  assert.equal(await homepage.text(), 'web interface')

  const browser = await request('/calls', 'GET')
  assert.equal(browser.status, 302)
  assert.equal(browser.headers.get('Location'), 'https://demo.helpbox.live/')
  const response = await request('/calls', 'POST')
  assert.equal(response.status, 201)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const { id, url, token } = await response.json()
  assert.equal(url, env.LIVEKIT_URL)
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  assert.equal(writes.mock.callCount(), 1)
  assert.equal(JSON.parse(writes.mock.calls[0].arguments[1].body).p_room, 'helpbox-demo-' + id)
  assert.equal(claims.attributes.role, 'client')
  assert.equal(claims.video.room, 'helpbox-demo-' + id)
})
