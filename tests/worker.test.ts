import assert from 'node:assert/strict'
import { test } from 'node:test'
import worker from '../cloud/clients/webclient/worker.js'

test('token requests preserve method and body when forwarded to the backend', async () => {
  const request = new Request('https://client.example/token', { method: 'POST', body: '{"room_name":"example"}' })
  const response = await worker.fetch(request, { BACKEND: { fetch: async (forwarded: Request) => {
    assert.equal(forwarded, request)
    assert.equal(await forwarded.text(), '{"room_name":"example"}')
    return new Response('backend', { status: 201 })
  } } })
  assert.equal(response.status, 201)
})

test('legacy agent invitation redirects preserve the call path and query', async () => {
  const response = await worker.fetch(new Request('https://client.example/agent/call/example?room=code'), { AGENT_URL: 'https://staff.example' })
  assert.equal(response.status, 307)
  assert.equal(response.headers.get('Location'), 'https://staff.example/call/example?room=code')
  assert.equal((await worker.fetch(new Request('https://client.example/agents'), {})).status, 404)
})
