import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk'
import { reconcileCalls } from '../clients/backend/src/call-history.ts'
import { roomPrefix, urls, worker } from './site.ts'

const room = roomPrefix + crypto.randomUUID()
const env = {
  LIVEKIT_URL: 'wss://calls.invalid', LIVEKIT_API_KEY: 'test', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long',
  SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'server-key', AGENT_URL: urls.staff,
} as Env & { AGENT_URL: string, ASSETS: { fetch(request: Request): Promise<Response> } }

test('a demo call is saved before issuing a token, with the same room on retries', async t => {
  t.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({ creationTimeMs: 1234000n }))
  const ids: string[] = []
  const write = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(String(url), env.SUPABASE_URL + '/rest/v1/rpc/save_demo_call')
    assert.equal(new Headers(init.headers).get('apikey'), 'server-key')
    const data = JSON.parse(init.body)
    assert.equal(data.p_started_at, new Date(1234000).toISOString())
    assert.equal(data.p_user, null)
    ids.push(data.p_room)
    return new Response(null, { status: ids.length === 2 ? 204 : 503 })
  })
  const start = () => worker.fetch(new Request(urls.client + '/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  }), env, {} as ExecutionContext)
  const first = await start()
  assert.equal(first.status, 201)
  const { room_name } = await first.json()
  assert.deepEqual(ids, [room_name, room_name])
  const failed = await start()
  assert.equal(failed.status, 503)
  assert.equal((await failed.json()).participant_token, undefined)
  assert.equal(write.mock.callCount(), 4)
})

test('agent assignment uses Supabase identity and explicit hang-ups only end the signed room', async t => {
  let metadata = ''
  let assigned = false
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [
    { name: room, creationTimeMs: BigInt(Date.now() - 15000), numParticipants: 1, metadata },
  ])
  t.mock.method(RoomServiceClient.prototype, 'listParticipants', async () => assigned
    ? [{ attributes: { role: 'client' } }, { attributes: { role: 'agent' } }]
    : [{ attributes: { role: 'client' } }])
  const agent = crypto.randomUUID()
  const writes: [string, Record<string, unknown>][] = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/auth/v1/user')) return Response.json({ id: agent, email_confirmed_at: '2026-01-01', app_metadata: { staff: true } })
    writes.push([new URL(url).pathname, JSON.parse(init.body)])
    return new Response(null, { status: 204 })
  })
  t.mock.method(RoomServiceClient.prototype, 'updateRoomMetadata', async () => ({}))
  const sent = t.mock.method(RoomServiceClient.prototype, 'sendData', async () => { throw new Error('offline') })
  const join = (answer: boolean) => worker.fetch(new Request(urls.staff + '/token', {
    method: 'POST', headers: { Origin: urls.staff, Cookie: '__Host-helpbox-staff=test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'agent', room_name: room, answer, agent_id: crypto.randomUUID() }),
  }), env, {} as ExecutionContext)
  metadata = 'ended:' + Date.now()
  assert.equal((await join(true)).status, 409)
  assert.equal((await join(false)).status, 400)
  metadata = ''
  assigned = true
  assert.equal((await join(true)).status, 409)
  assert.equal((await join(false)).status, 400)
  assert.equal(writes.length, 0)
  assert.equal(sent.mock.callCount(), 0)
  assigned = false
  // The caller is told once the answer is accepted. A failed message never blocks the call.
  assert.equal((await join(true)).status, 201)
  assert.equal(sent.mock.callCount(), 1)
  assert.equal(sent.mock.calls[0].arguments[0], room)
  assert.deepEqual(sent.mock.calls[0].arguments[3], { topic: 'helpbox-answered' })
  assert.equal(writes[0][1].p_user, agent)
  const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { identity: 'test' })
  token.addGrant({ roomJoin: true, room })
  const auth = 'Bearer ' + await token.toJwt()
  const ctx = {} as ExecutionContext
  const leave = (query: string) => worker.fetch(new Request(urls.client + '/call-departure' + query, {
    method: 'POST', headers: { Authorization: auth },
  }), env, ctx)
  await leave('')
  assert.equal(writes.length, 1)
  assert.equal((await leave('?ended=1')).status, 204)
  assert.equal(writes[1][0], '/rest/v1/rpc/end_demo_calls')
  assert.deepEqual(writes[1][1].p_rooms, [room])
})

test('only the agent who answered can return to a call after a refresh', async t => {
  const agent = crypto.randomUUID()
  let owner = agent
  let user = agent
  let metadata = 'departed:' + Date.now()
  let people = [{ attributes: { role: 'client' } }]
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [
    { name: room, creationTimeMs: BigInt(Date.now() - 60000), numParticipants: people.length, metadata },
  ])
  const listed = t.mock.method(RoomServiceClient.prototype, 'listParticipants', async () => people)
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(String(input))
    // Being unavailable must not lock an agent out of a call in progress.
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user, email_confirmed_at: '2026-01-01', app_metadata: { staff: true, staff_away: true } })
    if (url.pathname === '/rest/v1/Call') {
      assert.equal(url.searchParams.get('room_name'), 'eq.' + room)
      assert.equal(url.searchParams.get('ended_at'), 'is.null')
      return Response.json(url.searchParams.get('agent_id') === 'eq.' + owner ? [{ room_name: room }] : [])
    }
    assert.equal(JSON.parse(init.body).p_user, agent)
    return new Response(null, { status: 204 })
  })
  const join = async (body: object) => (await worker.fetch(new Request(urls.staff + '/token', {
    method: 'POST', headers: { Origin: urls.staff, Cookie: '__Host-helpbox-staff=test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'agent', room_name: room, ...body }),
  }), env, {} as ExecutionContext)).status
  const sent = t.mock.method(RoomServiceClient.prototype, 'sendData', async () => {})
  assert.equal(await join({ resume: true }), 201)
  assert.equal(sent.mock.callCount(), 0)
  assert.equal(await join({ answer: true }), 409)
  user = crypto.randomUUID()
  assert.equal(await join({ resume: true }), 409)
  user = agent
  owner = ''
  assert.equal(await join({ resume: true }), 409)
  owner = agent
  // The old page may still be leaving. A second open page never gets in.
  const both = [{ attributes: { role: 'client' } }, { attributes: { role: 'agent' } }]
  listed.mock.mockImplementationOnce(async () => both, listed.mock.callCount())
  assert.equal(await join({ resume: true }), 201)
  people = both
  assert.equal(await join({ resume: true }), 409)
  metadata = 'ended:' + Date.now()
  people = []
  assert.equal(await join({ resume: true }), 409)
})

test('reconciliation ignores other integrations and never closes calls on a LiveKit outage', async t => {
  const list = t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [
    { name: room }, { name: 'other' }, { name: roomPrefix + 'ended', metadata: 'ended:123' },
  ])
  const write = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(String(url), env.SUPABASE_URL + '/rest/v1/rpc/reconcile_demo_calls')
    assert.deepEqual(JSON.parse(init.body).p_active, [room])
    assert.equal(JSON.parse(init.body).p_prefix, roomPrefix)
    return new Response(null, { status: 204 })
  })
  await reconcileCalls(env, roomPrefix)
  list.mock.mockImplementation(async () => { throw Error('offline') })
  await assert.rejects(reconcileCalls(env, roomPrefix), /offline/)
  assert.equal(write.mock.callCount(), 1)
})
