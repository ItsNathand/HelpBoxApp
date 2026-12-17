import assert from 'node:assert/strict'
import { test } from 'node:test'

test('box subdomain serves calls separately from the demo web interface', async () => {
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const env = {
    LIVEKIT_URL: 'wss://calls.example',
    LIVEKIT_API_KEY: 'test',
    LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long',
    AGENT_URL: 'https://staff.demo.helpbox.live',
    ASSETS: { fetch: async (request: Request) => {
      if (new URL(request.url).pathname === '/client/') return new Response('web interface')
      throw Error('unexpected asset')
    } },
  }
  const request = (path: string, method: string) => demo.fetch(new Request('https://box.helpbox.live' + path, {
    method,
    body: method === 'POST' ? JSON.stringify({ role: 'agent', room_name: 'untrusted' }) : undefined,
  }), env, {} as ExecutionContext)

  const home = await demo.fetch(new Request('https://demo.helpbox.live/'), env, {} as ExecutionContext)
  assert.equal(await home.text(), 'web interface')
  assert.equal((await request('/', 'GET')).status, 404)
  assert.equal((await request('/calls', 'GET')).status, 405)
  const response = await request('/calls', 'POST')
  assert.equal(response.status, 201)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const { id, url, token } = await response.json()
  assert.equal(url, env.LIVEKIT_URL)
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  assert.equal(claims.attributes.role, 'client')
  assert.equal(claims.video.room, 'helpbox-demo-' + id)
})
