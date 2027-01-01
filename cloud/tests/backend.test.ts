import { RoomServiceClient } from 'livekit-server-sdk'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTokenApp } from '../backend/src/app.ts'
import { createRoomCodec } from '../clients/shared/src/rooms.ts'

const credentials = { LIVEKIT_URL: 'wss://calls.example', LIVEKIT_API_KEY: 'test-key', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long' }
const id = 'a0f35bcd-1234-4a56-8b90-123456789abc'

for (const prefix of ['helpbox-test-', 'helpbox-via-']) {
  const rooms = createRoomCodec(prefix)
  const app = createTokenApp(rooms, 'https://staff.example')
  const env = { ...credentials, SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test' }
  const post = (body: unknown, values = env) => app.request('/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }, values)

  test(`${prefix}: starting and joining share a room but receive distinct participant tokens`, async context => {
    context.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
    context.mock.method(RoomServiceClient.prototype, 'listRooms', async ([name]: string[]) => [{ name, numParticipants: 1, creationTimeMs: BigInt(Date.now()) }])
    context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
    const first = await post({ participant_name: ' Client ' })
    assert.equal(first.status, 201)
    assert.equal(first.headers.get('Cache-Control'), 'no-store')
    const session = await first.json()
    assert.ok(rooms.isRoom(session.room_name))
    assert.equal(session.server_url, credentials.LIVEKIT_URL)
    const second = await post({ room_name: session.room_name })
    assert.equal(second.status, 201)
    const joined = await second.json()
    assert.equal(joined.room_name, session.room_name)
    const claims = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    const client = claims(session.participant_token)
    assert.notEqual(client.sub, claims(joined.participant_token).sub)
    assert.equal(client.name, 'Client')
    assert.equal(client.video.room, session.room_name)
    assert.equal(client.video.roomJoin, true)
    assert.equal(client.exp - client.nbf, 600)
  })

  test(`${prefix}: invalid requests cannot mint tokens or cross integration boundaries`, async context => {
    const create = context.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
    for (const body of [null, [], 'text', { role: 'admin' }, { room_name: 'helpbox-other-' + id }, { room_name: prefix + id.toUpperCase() }, { room_name: 'invalid' }, { participant_name: '' }, { participant_name: 'x'.repeat(81) }]) {
      assert.equal((await post(body)).status, 400)
    }
    assert.equal((await post({ participant_name: 'x'.repeat(9000) })).status, 413)
    assert.equal((await app.request('/token', { method: 'POST', body: 'invalid', headers: { 'Content-Type': 'application/json' } }, env)).status, 400)
    assert.equal((await app.request('/token', { method: 'POST', body: '{}' }, env)).status, 415)
    assert.equal((await post({}, { ...env, LIVEKIT_API_SECRET: '' })).status, 503)
    assert.equal(create.mock.callCount(), 0)
  })
}

test('demo checks staff approval for queue access and agent tokens', async context => {
  const origin = 'https://staff.demo.helpbox.live'
  const app = createTokenApp(createRoomCodec('helpbox-demo-'), origin)
  const env = { ...credentials, SUPABASE_URL: 'https://auth.example', SUPABASE_SECRET_KEY: 'test' }
  const headers = { Origin: origin, Cookie: '__Host-helpbox-staff=session', 'Content-Type': 'application/json' }
  const agent = (answer = true) => app.request(origin + '/token', { method: 'POST', headers, body: JSON.stringify(
    answer ? { role: 'agent', room_name: 'helpbox-demo-' + id, answer } : { role: 'agent' }) }, env)
  context.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [
    { name: 'helpbox-demo-' + id, numParticipants: 1, creationTimeMs: BigInt(Date.now()) },
  ])
  context.mock.method(RoomServiceClient.prototype, 'listParticipants', async () => [{ attributes: { role: 'client' } }])
  context.mock.method(RoomServiceClient.prototype, 'sendData', async () => {})
  let user = { id: 'new', email_confirmed_at: '2026-01-01', user_metadata: { staff: true }, app_metadata: {} }
  context.mock.method(globalThis, 'fetch', async (url: unknown) => Response.json(
    String(url).includes('/rest/v1/Call') ? [{ room_name: 'helpbox-demo-' + id }] : user))
  assert.equal((await app.request(origin + '/calls', { headers }, env)).status, 401)
  assert.equal((await agent()).status, 401)
  user.app_metadata = { staff: true }
  assert.equal((await agent(false)).status, 400)
  assert.equal((await agent()).status, 201)
  // The server hides the queue and refuses answers while the agent is unavailable.
  user.app_metadata = { staff: true, staff_away: true }
  const paused = await app.request(origin + '/calls', { headers }, env)
  assert.deepEqual(await paused.json(), { calls: [], away: true })
  assert.equal((await agent()).status, 409)
  user.app_metadata = { staff: true, staff_away: false }
  const waiting = await app.request(origin + '/calls', { headers }, env)
  assert.equal((await waiting.json()).calls.length, 1)
  assert.equal((await agent()).status, 201)
  user = { ...user, id, app_metadata: {} }
  assert.equal((await agent()).status, 401)
  user.app_metadata = { staff: false }
  assert.equal((await agent()).status, 401)
})

test('demo clients receive a client role and permission to send files', async context => {
  const reserve = context.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
  const app = createTokenApp(createRoomCodec('helpbox-demo-'), 'https://staff.demo.helpbox.live')
  const writes = context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  const response = await app.request('/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  }, { ...credentials, SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test' })
  const { participant_token, room_name } = await response.json()
  assert.equal(writes.mock.callCount(), 1)
  assert.equal(String(writes.mock.calls[0].arguments[0]), 'https://storage.invalid/rest/v1/rpc/save_demo_call')
  assert.equal(JSON.parse(writes.mock.calls[0].arguments[1].body).p_room, room_name)
  assert.deepEqual(reserve.mock.calls[0].arguments[0], {
    name: room_name, emptyTimeout: 60, departureTimeout: 60, maxParticipants: 2,
  })
  const claims = JSON.parse(Buffer.from(participant_token.split('.')[1], 'base64url').toString())
  assert.equal(claims.attributes.role, 'client')
  assert.equal(claims.video.canPublishData, true)
})

test('a refreshed caller keeps the original queue time ahead of newer callers', async context => {
  const { waitingCalls } = await import('../backend/src/queue.ts')
  const rooms = [
    { name: 'newer', creationTimeMs: 20000n, numParticipants: 1 },
    { name: 'reserved', creationTimeMs: BigInt(Date.now()), numParticipants: 0 },
    { name: 'refreshed', creationTimeMs: 10000n, numParticipants: 1 },
    { name: 'ended', creationTimeMs: 5000n, numParticipants: 1, metadata: 'ended:30000' },
    { name: 'left', creationTimeMs: BigInt(Date.now()), numParticipants: 0, metadata: 'departed:' + Date.now() },
  ]
  context.mock.method(RoomServiceClient.prototype, 'listRooms', async () => rooms)
  context.mock.method(RoomServiceClient.prototype, 'listParticipants', async (name: string) => name === 'reserved'
    ? []
    : [{ joinedAt: name === 'refreshed' ? 30n : 20n, attributes: { role: 'client' } }])
  context.mock.method(globalThis, 'fetch', async () => Response.json(rooms.map(room => ({ room_name: room.name }))))
  const env = { ...credentials, SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test' } as Env
  const waiting = await waitingCalls(env, { ...createRoomCodec('helpbox-demo-'), isRoom: (_: unknown): _ is string => true })
  assert.deepEqual(waiting.map(call => call.room), ['refreshed', 'newer', 'reserved'])
  assert.equal(waiting[0].joinedAt, 10000)
  assert.equal(waiting[1].joinedAt, 20000)
})

test('staff session exchange, origin checks, revocation and logout', async t => {
  const origin = 'https://staff.demo.helpbox.live'
  const app = createTokenApp(createRoomCodec('helpbox-demo-'), origin)
  const env = { ...credentials, SUPABASE_URL: 'https://auth.example', SUPABASE_SECRET_KEY: 'test' }
  const auth = { Origin: origin, 'CF-Connecting-IP': '192.0.2.7' }
  const credentialsBody = JSON.stringify({ email: 'zoe@example.com', password: 'secret' })
  const session = (method: string, headers: Record<string, string>) =>
    app.request(origin + '/staff-session', { method, headers, ...(method === 'POST' ? { body: credentialsBody } : {}) }, env)
  let user = { id, email_confirmed_at: '', app_metadata: { staff: true, staff_name: 'Zoé' }, is_anonymous: false }
  let loggedOut = false
  let offline = false
  let wrongPassword = false
  const verify = t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (init.method === 'PUT') {
      assert.equal(String(url), env.SUPABASE_URL + '/auth/v1/admin/users/' + id)
      const { app_metadata } = JSON.parse(init.body)
      assert.deepEqual(Object.keys(app_metadata), ['staff_away'])
      Object.assign(user.app_metadata, app_metadata)
      return Response.json(user)
    }
    if (String(url) === env.SUPABASE_URL + '/auth/v1/token?grant_type=password') {
      assert.equal(new Headers(init.headers).get('sb-forwarded-for'), '192.0.2.7')
      assert.equal(init.body, credentialsBody)
      return wrongPassword ? Response.json({ error_code: 'invalid_credentials' }, { status: 400 }) : Response.json({ access_token: 'verified.session.token' })
    }
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer verified.session.token')
    if (String(url) === env.SUPABASE_URL + '/auth/v1/logout?scope=local') {
      loggedOut = true
      return new Response(null, { status: 204 })
    }
    assert.equal(String(url), env.SUPABASE_URL + '/auth/v1/user')
    return offline ? new Response(null, { status: 503 }) : Response.json(user)
  })
  assert.equal((await session('POST', { ...auth, Origin: 'https://demo.helpbox.live' })).status, 403)
  assert.equal((await session('POST', {})).status, 403)
  assert.equal((await session('GET', auth)).status, 401)
  assert.equal((await app.request(origin + '/calls', { headers: auth }, env)).status, 401)
  assert.equal(verify.mock.callCount(), 0)
  assert.equal((await app.request(origin + '/staff-session', { method: 'POST', headers: auth, body: '{"email":"zoe@example.com"}' }, env)).status, 400)
  assert.equal(verify.mock.callCount(), 0)
  wrongPassword = true
  assert.equal((await session('POST', auth)).status, 401)
  wrongPassword = false
  // Without staff access there is no cookie, and the new session is closed.
  const refused = await session('POST', auth)
  assert.equal(refused.status, 403)
  assert.equal(refused.headers.get('Set-Cookie'), null)
  assert.ok(loggedOut)
  loggedOut = false
  user.email_confirmed_at = '2026-01-01'
  user.is_anonymous = true
  assert.equal((await session('POST', auth)).status, 403)
  loggedOut = false
  user.is_anonymous = false
  const login = await session('POST', auth)
  assert.equal(login.status, 204)
  assert.equal(login.headers.get('X-Staff-Name'), 'Zo%C3%A9')
  assert.equal(await login.text(), '')
  const cookie = login.headers.get('Set-Cookie')!
  for (const attr of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/']) assert.ok(cookie.includes(attr), attr)
  assert.doesNotMatch(cookie, /Domain=/i)
  const headers = { Cookie: cookie.split(';')[0], Origin: origin }
  assert.equal((await session('GET', headers)).status, 204)
  // A second session of the same agent reads the status set by the first.
  const second = { Cookie: headers.Cookie, Origin: origin }
  const setAway = (value: string, from: Record<string, string>) => app.request(origin + '/staff-session?away=' + value, { method: 'PUT', headers: from }, env)
  assert.equal((await setAway('1', { ...headers, Origin: 'https://demo.helpbox.live' })).status, 403)
  assert.equal((await setAway('1', { Origin: origin })).status, 401)
  assert.equal((await setAway('yes', headers)).status, 400)
  assert.equal((await session('GET', second)).headers.get('X-Staff-Away'), '0')
  assert.equal((await setAway('1', headers)).status, 204)
  assert.equal((await session('GET', second)).headers.get('X-Staff-Away'), '1')
  assert.equal((await setAway('0', second)).status, 204)
  assert.equal((await session('GET', headers)).headers.get('X-Staff-Away'), '0')
  assert.equal((await session('DELETE', { ...headers, Origin: 'https://demo.helpbox.live' })).status, 403)
  assert.equal(loggedOut, false)
  assert.equal((await app.request('https://demo.helpbox.live/token', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'agent' }),
  }, env)).status, 403)
  offline = true
  assert.equal((await session('GET', headers)).status, 503)
  offline = false
  user.app_metadata.staff = false
  assert.equal((await session('GET', headers)).status, 401)
  assert.equal((await app.request(origin + '/calls', { headers }, env)).status, 401)
  const logout = await session('DELETE', headers)
  assert.equal(logout.status, 204)
  assert.match(logout.headers.get('set-cookie')!, /Max-Age=0/i)
  assert.ok(loggedOut)
})

test('signing in saves the browser language only when the account has none', async t => {
  const origin = 'https://staff.demo.helpbox.live'
  const app = createTokenApp(createRoomCodec('helpbox-demo-'), origin)
  const env = { ...credentials, SUPABASE_URL: 'https://auth.example', SUPABASE_SECRET_KEY: 'test' }
  const user = { id: 'agent', email_confirmed_at: '2026-01-01', app_metadata: { staff: true }, user_metadata: {} as { language?: string } }
  const saved: unknown[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    if (url.pathname === '/auth/v1/token') return Response.json({ access_token: 'a.b.c' })
    if (init.method === 'PUT') {
      const body = JSON.parse(String(init.body))
      saved.push(body)
      Object.assign(user.user_metadata, body.user_metadata)
    }
    return Response.json(user)
  })
  const signIn = (language: string) => app.request(origin + '/staff-session', {
    method: 'POST', headers: { Origin: origin, 'Accept-Language': language }, body: '{"email":"a@b.c","password":"p"}',
  }, env)
  assert.equal((await signIn('fr-FR,fr;q=0.9')).status, 204)
  assert.equal((await signIn('de')).status, 204)
  assert.deepEqual(saved.splice(0), [{ user_metadata: { language: 'fr' } }])
  user.user_metadata = {}
  await signIn('pl-PL')
  assert.deepEqual(saved, [{ user_metadata: { language: 'en' } }])
})

test('password emails and new passwords go through the staff site', async t => {
  const origin = 'https://staff.demo.helpbox.live'
  const app = createTokenApp(createRoomCodec('helpbox-demo-'), origin)
  const env = { ...credentials, SUPABASE_URL: 'https://auth.example', SUPABASE_SECRET_KEY: 'test' }
  let answer = () => Response.json({})
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit = {}) => {
    calls.push(`${init.method ?? 'GET'} ${url.pathname}${url.search} ${init.body ?? ''}`)
    return answer()
  })
  const send = (method: string, body: object, from = origin) => app.request(origin + '/staff-password', {
    method, headers: { Origin: from }, body: JSON.stringify(body),
  }, env)
  const reset = { email: 'zoe@example.com' }, choice = { token: 'a.b.c', password: 'long enough' }
  assert.equal((await send('POST', reset, 'https://evil.invalid')).status, 403)
  assert.equal((await send('PUT', choice, 'https://evil.invalid')).status, 403)
  assert.equal((await send('POST', {})).status, 400)
  assert.equal((await send('PUT', { ...choice, token: 'not a token' })).status, 400)
  assert.deepEqual(calls, [])
  assert.equal((await send('POST', reset)).status, 204)
  assert.deepEqual(calls, [`POST /auth/v1/recover?redirect_to=${encodeURIComponent(origin + '/')} ${JSON.stringify(reset)}`])
  for (const [status, code, expected] of [[429, '', 429], [500, '', 503]] as const) {
    answer = () => Response.json({ error_code: code }, { status })
    assert.equal((await send('POST', reset)).status, expected)
  }
  for (const [status, code, expected] of [[403, 'bad_jwt', 401], [422, 'weak_password', 422], [500, '', 503]] as const) {
    answer = () => Response.json({ error_code: code }, { status })
    const response = await send('PUT', choice)
    assert.equal(response.status, expected)
    assert.equal(response.headers.get('Set-Cookie'), null)
  }
})
