import { RoomServiceClient } from 'livekit-server-sdk'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTokenApp } from '../clients/backend/src/app.ts'
import { createRoomCodec } from '../clients/webclient/src/rooms.ts'

const credentials = { LIVEKIT_URL: 'wss://calls.example', LIVEKIT_API_KEY: 'test-key', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long' }
const id = 'a0f35bcd-1234-4a56-8b90-123456789abc'

for (const prefix of ['helpbox-test-', 'helpbox-via-']) {
  const app = createTokenApp(prefix)
  const post = (body: unknown, env = credentials) => app.request('/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, env)

  test(`${prefix}: starting and joining share a room but receive distinct participant tokens`, async () => {
    const first = await post({ participant_name: 'Client' })
    assert.equal(first.status, 201)
    assert.equal(first.headers.get('Cache-Control'), 'no-store')
    const session = await first.json()
    assert.ok(createRoomCodec(prefix).isRoom(session.room_name))
    assert.equal(session.server_url, credentials.LIVEKIT_URL)
    const second = await post({ room_name: session.room_name, participant_name: 'Agent' })
    assert.equal(second.status, 201)
    const joined = await second.json()
    assert.equal(joined.room_name, session.room_name)
    const claims = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    const client = claims(session.participant_token), agent = claims(joined.participant_token)
    assert.notEqual(client.sub, agent.sub)
    assert.equal(client.video.room, session.room_name)
    assert.equal(client.video.roomJoin, true)
    assert.equal(client.video.canPublishData, false)
    assert.equal(client.exp - client.nbf, 600)
  })

  test(`${prefix}: invalid requests cannot mint tokens or cross integration boundaries`, async () => {
    for (const body of [null, [], 'text', { room_name: 'helpbox-other-' + id }, { room_name: prefix + id.toUpperCase() }, { room_name: 'invalid' }, { participant_name: '' }, { participant_name: 'x'.repeat(81) }]) {
      assert.equal((await post(body)).status, 400)
    }
    assert.equal((await post({ participant_name: 'x'.repeat(5000) })).status, 413)
    assert.equal((await app.request('/token', { method: 'POST', body: 'invalid', headers: { 'Content-Type': 'application/json' } }, credentials)).status, 400)
    assert.equal((await app.request('/token', { method: 'POST', body: '{}' }, credentials)).status, 415)
    assert.equal((await post({}, { ...credentials, LIVEKIT_API_SECRET: '' })).status, 503)
  })
}

test('one backend app creates rooms for each configured integration prefix', async () => {
  const app = createTokenApp(['helpbox-test-', 'helpbox-via-', 'helpbox-demo-'])
  for (const prefix of ['helpbox-test-', 'helpbox-via-', 'helpbox-demo-']) {
    const response = await app.request('/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_prefix: prefix }),
    }, credentials)
    assert.equal(response.status, 201)
    assert.ok(createRoomCodec(prefix).isRoom((await response.json()).room_name))
  }
  const invalid = await app.request('/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_prefix: 'helpbox-other-' }),
  }, credentials)
  assert.equal(invalid.status, 400)
})

test('demo checks staff approval for queue access and agent tokens', async context => {
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))).toString('hex')
  const app = createTokenApp('helpbox-demo-', [hash])
  const env = { ...credentials, SUPABASE_URL: 'https://auth.example', SUPABASE_SECRET_KEY: 'test' }
  const headers = { Authorization: 'Bearer session', 'Content-Type': 'application/json' }
  const agent = () => app.request('/token', { method: 'POST', headers, body: JSON.stringify({ role: 'agent' }) }, env)
  let user = { id: 'new', user_metadata: { staff: true }, app_metadata: {} }
  context.mock.method(globalThis, 'fetch', async () => Response.json(user))
  assert.equal((await app.request('/calls', { headers }, env)).status, 401)
  assert.equal((await agent()).status, 401)
  user.app_metadata = { staff: true }
  assert.equal((await agent()).status, 201)
  user = { ...user, id, app_metadata: {} }
  assert.equal((await agent()).status, 201)
  user.app_metadata = { staff: false }
  assert.equal((await agent()).status, 401)
})

test('demo clients receive a client role and permission to send files', async context => {
  const reserve = context.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
  const app = createTokenApp('helpbox-demo-', [])
  const response = await app.request('/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  }, credentials)
  const { participant_token, room_name } = await response.json()
  assert.deepEqual(reserve.mock.calls[0].arguments[0], {
    name: room_name, emptyTimeout: 60, departureTimeout: 60, maxParticipants: 2,
  })
  const claims = JSON.parse(Buffer.from(participant_token.split('.')[1], 'base64url').toString())
  assert.equal(claims.attributes.role, 'client')
  assert.equal(claims.video.canPublishData, true)
})

test('a refreshed caller keeps the original queue time ahead of newer callers', async context => {
  const { waitingCalls } = await import('../clients/backend/src/queue.ts')
  const rooms = [
    { name: 'newer', creationTimeMs: 20000n, numParticipants: 1 },
    { name: 'refreshed', creationTimeMs: 10000n, numParticipants: 1 },
    { name: 'ended', creationTimeMs: 5000n, numParticipants: 1, metadata: 'ended:30000' },
  ]
  context.mock.method(RoomServiceClient.prototype, 'listRooms', async () => rooms)
  context.mock.method(RoomServiceClient.prototype, 'listParticipants', async (name: string) => [
    { joinedAt: name === 'refreshed' ? 30n : 20n, attributes: { role: 'client' } },
  ])
  assert.deepEqual(await waitingCalls(credentials, () => true), [
    { room: 'refreshed', joinedAt: 10000 }, { room: 'newer', joinedAt: 20000 },
  ])
})
