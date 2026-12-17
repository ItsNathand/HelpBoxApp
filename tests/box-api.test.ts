import assert from 'node:assert/strict'
import { test } from 'node:test'

test('HelpBox root serves the box call API', async () => {
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const env = {
    LIVEKIT_URL: 'wss://calls.example',
    LIVEKIT_API_KEY: 'test',
    LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long',
    AGENT_URL: 'https://staff.demo.helpbox.live',
    ASSETS: { fetch: async () => { throw Error('unexpected asset') } },
  }
  const request = (method: string) => demo.fetch(new Request('https://helpbox.live/calls', {
    method,
    body: method === 'POST' ? JSON.stringify({ role: 'agent', room_name: 'untrusted' }) : undefined,
  }), env, {} as ExecutionContext)

  assert.equal((await request('GET')).status, 405)
  const response = await request('POST')
  assert.equal(response.status, 201)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const { id, url, token } = await response.json()
  assert.equal(url, env.LIVEKIT_URL)
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  assert.equal(claims.attributes.role, 'client')
  assert.equal(claims.video.room, 'helpbox-demo-' + id)
})
