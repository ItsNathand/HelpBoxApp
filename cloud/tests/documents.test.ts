import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk'
import demo from '../integrations/demo/worker.ts'
import { urls } from '../integrations/demo/config.ts'

test('private Demo documents are restricted to the signed room and the attending agent', async t => {
  const room = 'helpbox-demo-' + crypto.randomUUID()
  const env = {
    LIVEKIT_API_KEY: 'test', LIVEKIT_API_SECRET: 'test-secret', LIVEKIT_URL: 'wss://test.invalid',
    SUPABASE_SECRET_KEY: 'secret', SUPABASE_URL: 'https://storage.invalid',
  }
  async function request(role: string, method: string, options: RequestInit = {}, query = '') {
    const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity: role, attributes: { role },
    })
    token.addGrant({ roomJoin: true, room })
    const origin = method === 'POST' ? urls.client : urls.staff
    return demo.fetch(new Request(origin + '/documents' + query, {
      ...options, method, headers: { ...options.headers, Authorization: 'Bearer ' + await token.toJwt() },
    }), env as Env, {} as ExecutionContext)
  }
  let active = true
  let joined = false
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => active ? [{ name: room, numParticipants: 1 }] : [])
  t.mock.method(RoomServiceClient.prototype, 'listParticipants', async () =>
    joined ? [{ identity: 'agent', attributes: { role: 'agent' } }] : [])
  const names: string[] = []
  const storage = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new Headers(init.headers).get('apikey'), 'secret')
    const root = env.SUPABASE_URL + '/storage/v1/object/'
    if (url === root + 'list/calls') {
      assert.equal(JSON.parse(init.body).prefix, room + '/')
      return Response.json(names.map(name => ({ name })))
    }
    if (init.method === 'POST') {
      assert.ok(url.startsWith(root + 'calls/' + room + '/'))
      names.push(url.split('/').pop())
    } else {
      assert.equal(url, root + 'authenticated/calls/' + room + '/' + names[0])
    }
    return new Response('file')
  })
  assert.equal((await request('client', 'GET')).status, 403)
  assert.equal((await request('agent', 'POST')).status, 403)
  assert.equal((await request('agent', 'GET')).status, 403)
  assert.equal((await request('client', 'POST', { body: 'bad' })).status, 415)
  const headers = { 'Content-Type': 'image/png', 'Content-Length': '8', 'X-File-Name': 'ticket.png' }
  assert.equal((await request('client', 'POST', { headers: { ...headers, 'Content-Length': '10485761' }, body: 'file' })).status, 413)
  assert.equal(storage.mock.callCount(), 0)
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  assert.equal((await request('client', 'POST', { headers, body: '<script>' })).status, 415)
  assert.equal(names.length, 0)
  assert.equal((await request('client', 'POST', { headers, body: png })).status, 201)
  assert.match(names[0], /_ticket\.png$/)
  joined = true
  assert.deepEqual(await (await request('agent', 'GET')).json(), names)
  assert.equal((await request('agent', 'GET', {}, '?file=../other')).status, 400)
  assert.equal(await (await request('agent', 'GET', {}, '?file=' + names[0])).text(), 'file')
  active = false
  assert.equal((await request('agent', 'GET')).status, 410)
})
