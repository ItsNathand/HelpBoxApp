import { test } from 'node:test'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { adsFolder, urls, worker } from './site.ts'

const env = { SUPABASE_URL: 'https://auth.invalid', SUPABASE_SECRET_KEY: 'sb_secret_test' } as Env
const root = { id: 'root', email: 'root@example.test', email_confirmed_at: '2026-01-01', app_metadata: { staff: true, superstaff: true } }
const agent = { id: 'agent', email: 'agent@example.com', email_confirmed_at: '2026-01-01', app_metadata: { staff: true } }
const former = { id: 'former', email: 'former@example.com', email_confirmed_at: '2026-01-01', app_metadata: { staff: false } }
const pending = { id: 'pending', email: 'pending@example.com', app_metadata: {} }

function supabase(t: TestContext, { user = root as object, create = () => Response.json({ id: 'new' }) } = {}) {
  const writes: { method: string; path: string; body: any }[] = []
  let ads = [{ src: '/assets/ads/a.png', alt: { en: 'A' } }]
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const { pathname } = new URL(input)
    const method = init.method || 'GET'
    if (pathname === '/auth/v1/user') return Response.json(user)
    if (method !== 'GET') writes.push({ method, path: pathname, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body })
    if (pathname === '/auth/v1/admin/users') return method === 'POST' ? create() : Response.json({ users: [root, agent, former, pending] })
    if (pathname.endsWith(adsFolder.replace('/storage/v1/object', '') + 'list.json')) {
      if (method === 'PUT') ads = JSON.parse(String(init.body))
      return Response.json(ads)
    }
    return Response.json({})
  })
  const send = (path: string, body?: BodyInit, headers = {}) => worker.fetch(new Request(urls.staff + path, {
    method: body ? 'POST' : 'GET', body, headers: { Origin: urls.staff, Cookie: '__Host-helpbox-staff=token', ...headers },
  }), env as never, {} as ExecutionContext)
  const add = (values: object) => send('/manage/staff', JSON.stringify({ id: '', name: 'New Agent', ...values }))
  return { writes, send, add }
}

test('SuperStaff creates a confirmed staff account with any email', async t => {
  const { writes, add } = supabase(t)
  assert.equal((await add({ email: ' New@Custom.org ', password: 'long enough', superstaff: true })).status, 201)
  assert.deepEqual(writes, [{ method: 'POST', path: '/auth/v1/admin/users', body: {
    email: 'new@custom.org', password: 'long enough', email_confirm: true,
    app_metadata: { staff: true, superstaff: false, staff_name: 'New Agent' },
  } }])
})

test('existing accounts keep their password when they get staff access', async t => {
  const { writes, add } = supabase(t)
  assert.equal((await add({ email: former.email, password: '' })).status, 204)
  assert.equal(writes[0].path, '/auth/v1/admin/users/former')
  assert.deepEqual(writes[0].body, { app_metadata: { staff: true, superstaff: false, staff_name: 'New Agent' } })
})

test('refused staff additions explain why and change nothing', async t => {
  const { writes, add } = supabase(t)
  for (const [values, status, error] of [
    [{ email: 'new@custom.org', password: 'short' }, 400, 'weak-password'],
    [{ email: 'new@custom.org', password: 'é'.repeat(40) }, 400, 'weak-password'],
    [{ email: 'nonsense', password: 'long enough' }, 400, 'invalid-email'],
    [{ email: former.email, password: 'long enough' }, 409, 'account-exists'],
    [{ email: agent.email }, 409, 'already-staff'],
    [{ email: pending.email }, 409, 'unconfirmed'],
  ] as const) {
    const response = await add(values)
    assert.equal(response.status, status)
    assert.deepEqual(await response.json(), { error })
  }
  assert.deepEqual(writes, [])
})

test('an empty password sends an invitation, and it can be resent or withdrawn', async t => {
  const waiting = { id: 'waiting', email: 'waiting@example.com', invited_at: '2026-01-01', app_metadata: { staff: true, staff_name: 'W' } }
  const accepted = { id: 'accepted', email: 'accepted@example.com', invited_at: '2026-01-01', email_confirmed_at: '2026-01-01', app_metadata: {} }
  let answer = () => Response.json({ id: 'invited' })
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/user') return Response.json(root)
    if (!init.method || init.method === 'GET') return Response.json({ users: [root, waiting, accepted, pending] })
    const body = JSON.parse(String(init.body))
    calls.push([init.method, url.pathname, body.email ?? body.app_metadata.staff].join(' '))
    if (/\/(invite|recover)$/.test(url.pathname)) {
      assert.equal(url.searchParams.get('redirect_to'), urls.staff + '/')
      return answer()
    }
    return Response.json({})
  })
  const post = (values: object) => worker.fetch(new Request(urls.staff + '/manage/staff', {
    method: 'POST', body: JSON.stringify({ id: '', name: 'New', password: '', ...values }),
    headers: { Origin: urls.staff, Cookie: '__Host-helpbox-staff=token' },
  }), env as never, {} as ExecutionContext)
  assert.equal((await post({ email: 'New@custom.org' })).status, 202)
  assert.deepEqual(calls.splice(0), ['POST /auth/v1/invite new@custom.org', 'PUT /auth/v1/admin/users/invited true'])
  assert.equal((await post({ email: waiting.email })).status, 202)
  assert.deepEqual(calls.splice(0), ['POST /auth/v1/invite waiting@example.com', 'PUT /auth/v1/admin/users/waiting true'])
  assert.equal((await post({ email: accepted.email })).status, 202)
  assert.deepEqual(calls.splice(0), ['POST /auth/v1/recover accepted@example.com', 'PUT /auth/v1/admin/users/accepted true'])
  assert.equal((await post({ id: 'waiting', remove: true })).status, 204)
  assert.deepEqual(calls.splice(0), ['PUT /auth/v1/admin/users/waiting false'])
  // Someone who registered the address themselves is still refused.
  assert.deepEqual(await (await post({ email: pending.email })).json(), { error: 'unconfirmed' })
  // A failed email never grants access.
  t.mock.method(console, 'error', () => {})
  for (const [status, code, reason] of [[400, 'email_address_not_authorized', 'email-not-set-up'], [429, 'over_email_send_rate_limit', 'email-limit'], [500, 'unexpected_failure', 'email-failed']] as const) {
    answer = () => Response.json({ error_code: code }, { status })
    assert.deepEqual(await (await post({ email: 'new@custom.org' })).json(), { error: reason })
    assert.equal(calls.splice(0).length, 1)
  }
})

test('invitations carry the chosen language, also when resent', async t => {
  const waiting = { id: 'waiting', email: 'waiting@example.com', invited_at: '2026-01-01', app_metadata: { staff: true } }
  const writes: [string, any][] = []
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const { pathname } = new URL(input)
    if (pathname === '/auth/v1/user') return Response.json(root)
    if (!init.method || init.method === 'GET') return Response.json({ users: [root, waiting] })
    writes.push([pathname, JSON.parse(String(init.body))])
    return Response.json({ id: 'invited' })
  })
  const invite = (email: string, language: string) => worker.fetch(new Request(urls.staff + '/manage/staff', {
    method: 'POST', body: JSON.stringify({ id: '', name: 'New', password: '', email, language }),
    headers: { Origin: urls.staff, Cookie: '__Host-helpbox-staff=token' },
  }), env as never, {} as ExecutionContext)
  assert.equal((await invite('new@custom.org', 'de')).status, 202)
  assert.deepEqual(writes.splice(0)[0], ['/auth/v1/invite', { email: 'new@custom.org', data: { language: 'de' } }])
  assert.equal((await invite(waiting.email, 'es')).status, 202)
  const [saved, sent] = writes.splice(0)
  assert.deepEqual(saved, ['/auth/v1/admin/users/waiting', { user_metadata: { language: 'es' } }])
  assert.equal(sent[0], '/auth/v1/invite')
  assert.equal((await invite('new@custom.org', '<b>')).status, 202)
  assert.deepEqual(writes[0], ['/auth/v1/invite', { email: 'new@custom.org' }])
})

test('SuperStaff can change the preferred language of a staff member', async t => {
  const { writes, send } = supabase(t)
  const list = await (await send('/manage/staff')).json() as { id: string; language: string }[]
  assert.ok(list.length && list.every(member => member.language === 'en'))
  const edit = (language: string) => send('/manage/staff', JSON.stringify({ id: agent.id, name: 'A', language }))
  assert.equal((await edit('fr')).status, 204)
  assert.deepEqual(writes.splice(0)[0].body.user_metadata, { language: 'fr' })
  assert.equal((await edit('xx')).status, 204)
  assert.equal(writes[0].body.user_metadata, undefined)
})

test('accepting a dashboard invitation grants staff access once', async t => {
  const user: Record<string, any> = { id: 'x', email: 'x@example.com', email_confirmed_at: '2026-01-01', invited_at: '2026-01-01', app_metadata: {} }
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    if (String(input).endsWith('/token?grant_type=password')) return Response.json({ access_token: 'a.b.c' })
    if (init.method === 'PUT') Object.assign(user.app_metadata, JSON.parse(String(init.body)).app_metadata)
    return Response.json(user)
  })
  const send = async (method: string, path: string, body: object) => (await worker.fetch(new Request(urls.staff + path, {
    method, headers: { Origin: urls.staff }, body: JSON.stringify(body),
  }), env as never, {} as ExecutionContext)).status
  const signIn = () => send('POST', '/staff-session', { email: user.email, password: 'long enough' })
  const accept = () => send('PUT', '/staff-password', { token: 'a.b.c', password: 'long enough' })
  assert.equal(await signIn(), 403)
  assert.equal(await accept(), 204)
  assert.equal(user.app_metadata.staff, true)
  user.app_metadata = { staff: false }
  assert.equal(await accept(), 403)
  // Public registration is not an invitation.
  user.app_metadata = {}
  delete user.invited_at
  assert.equal(await accept(), 403)
})

test('Supabase password rules are reported and outages are not', async t => {
  let status = 422
  const { add } = supabase(t, { create: () => Response.json({ error_code: status === 422 ? 'weak_password' : undefined }, { status }) })
  const values = { email: 'new@custom.org', password: 'password' }
  assert.deepEqual(await (await add(values)).json(), { error: 'weak-password' })
  status = 500
  t.mock.method(console, 'error', () => {})
  assert.equal((await add(values)).status, 503)
})

test('only SuperStaff on the staff origin can manage accounts', async t => {
  const { writes, add } = supabase(t, { user: agent })
  assert.equal((await add({ email: 'new@custom.org', password: 'long enough' })).status, 403)
  const other = supabase(t)
  assert.equal((await other.send('/manage/staff', '{}', { Origin: 'https://evil.invalid' })).status, 403)
  assert.deepEqual([...writes, ...other.writes], [])
})

test('ads are uploaded, listed, renamed and removed', async t => {
  const { writes, send } = supabase(t)
  const post = async (values: Record<string, string | File>) => {
    const form = new FormData()
    for (const [name, value] of Object.entries(values)) form.set(name, value)
    const encoded = new Response(form)
    const body = await encoded.arrayBuffer()
    return send('/manage/ads', body, { 'Content-Type': encoded.headers.get('Content-Type')!, 'Content-Length': String(body.byteLength) })
  }
  const list = async () => (await send('/manage/ads')).json() as Promise<{ id: string; name: string }[]>
  const png = new File([Uint8Array.from('\x89PNG\r\n\x1a\n....', c => c.charCodeAt(0))], 'b.png', { type: 'image/png' })
  assert.equal((await post({ id: '', name: 'B', file: png })).status, 204)
  const [, uploaded] = await list()
  assert.match(uploaded.id, /^\/waiting-ads\/[a-f0-9-]{36}\.png$/)
  assert.equal(writes[0].path, adsFolder + uploaded.id.split('/').pop())
  assert.equal((await post({ id: uploaded.id, name: 'C' })).status, 204)
  assert.equal((await list())[1].name, 'C')
  const deleted = () => writes.filter(w => w.method === 'DELETE').map(w => w.path)
  const stored = (id: string) => adsFolder + id.split('/').pop()
  assert.deepEqual(deleted(), [])
  // Replacing or removing an ad deletes its old image, after the list is saved.
  assert.equal((await post({ id: uploaded.id, name: 'C', file: png })).status, 204)
  const [, replaced] = await list()
  assert.notEqual(replaced.id, uploaded.id)
  assert.deepEqual(deleted(), [stored(uploaded.id)])
  assert.equal((await post({ id: replaced.id, remove: '1' })).status, 204)
  assert.deepEqual(deleted(), [stored(uploaded.id), stored(replaced.id)])
  assert.deepEqual(writes.slice(-2).map(w => w.method), ['PUT', 'DELETE'])
  assert.equal((await list()).length, 1)
  assert.equal((await post({ id: '', name: 'Fake', file: new File(['<html>'], 'x.png', { type: 'image/png' }) })).status, 415)
})

test('more than two SuperStaff devices block management until one signs out', async t => {
  const user = structuredClone(root) as typeof root & { app_metadata: { staff_devices?: Record<string, number> } }
  const signedOut = new Set<string>()
  const exp = Math.floor(Date.now() / 1000) + 3600
  const tokenOf = (id: string, expires = exp) => 'e30.' + Buffer.from(JSON.stringify({ session_id: id, exp: expires })).toString('base64url') + '.sig'
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const { pathname } = new URL(input)
    const token = new Headers(init.headers).get('Authorization')?.slice(7) || ''
    if (pathname === '/auth/v1/token') return Response.json({ access_token: tokenOf(JSON.parse(String(init.body)).email) })
    if (pathname === '/auth/v1/user') return signedOut.has(token) ? new Response(null, { status: 403 }) : Response.json(user)
    if (pathname === '/auth/v1/logout') signedOut.add(token)
    if (pathname === '/auth/v1/admin/users/root') Object.assign(user.app_metadata, JSON.parse(String(init.body)).app_metadata)
    if (pathname === '/auth/v1/admin/users') return Response.json({ users: [user] })
    return Response.json([])
  })
  // Signing in as an id returns the token of that id. The cookie is what the browser already had.
  const send = (path: string, id: string, method = 'GET', body?: string, cookie?: string) => {
    const login = path === '/staff-session' && method === 'POST'
    const held = login ? cookie : id
    return worker.fetch(new Request(urls.staff + path, {
      method, body: login ? JSON.stringify({ email: id, password: 'p' }) : body,
      headers: { Origin: urls.staff, ...(held ? { Cookie: '__Host-helpbox-staff=' + tokenOf(held) } : {}) },
    }), env as never, {} as ExecutionContext)
  }
  const devices = async (id: string) => (await send('/staff-session', id)).headers.get('X-Staff-Devices')

  // One closed earlier, and one saved by the old version as an expiry time.
  user.app_metadata.staff_devices = { closed: exp - 3600 - 200, old: exp }
  await send('/staff-session', 'a', 'POST')
  await send('/staff-session', 'b', 'POST')
  assert.equal(await devices('a'), '2')
  assert.equal((await send('/manage/ads', 'a')).status, 200)
  await send('/staff-session', 'c', 'POST')
  assert.deepEqual(Object.keys(user.app_metadata.staff_devices!), ['a', 'b', 'c'])
  assert.equal(await devices('a'), '3')
  for (const path of ['/manage/ads', '/manage/staff']) for (const id of ['a', 'b', 'c']) {
    const response = await send(path, id)
    assert.equal(response.status, 409)
    assert.deepEqual(await response.json(), { error: 'too-many-devices' })
  }
  assert.equal((await send('/manage/staff', 'a', 'POST', '{"id":"agent","remove":true}')).status, 409)
  assert.equal((await send('/manage', 'a')).status, 200)
  await send('/staff-session', 'b', 'DELETE')
  assert.equal(await devices('a'), '2')
  assert.equal((await send('/manage/staff', 'c')).status, 200)
  // A device that was signed in before counting began is added by its status check.
  user.app_metadata.staff_devices = {}
  await devices('a')
  await devices('c')
  assert.deepEqual(Object.keys(user.app_metadata.staff_devices), ['a', 'c'])
  // Closing a page without signing out frees its place, and coming back takes it again.
  const now = Math.floor(Date.now() / 1000)
  user.app_metadata.staff_devices = { a: now - 10, b: now - 100, c: now - 200 }
  assert.equal(await devices('a'), '2')
  assert.equal((await send('/manage/ads', 'a')).status, 200)
  assert.equal(user.app_metadata.staff_devices.a, now - 10)
  assert.equal(await devices('c'), '3')
  assert.equal((await send('/manage/ads', 'a')).status, 409)
  // Signing in again on one browser is still one device.
  user.app_metadata.staff_devices = { a: now, b: now }
  await send('/staff-session', 'a2', 'POST', undefined, 'a')
  assert.deepEqual(Object.keys(user.app_metadata.staff_devices), ['b', 'a2'])
})
