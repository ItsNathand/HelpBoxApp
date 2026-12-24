import { test } from 'node:test'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import demo from '../integrations/demo/worker.ts'
import { urls } from '../integrations/demo/config.ts'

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
    if (pathname.endsWith('/demo-ads/list.json')) {
      if (method === 'PUT') ads = JSON.parse(String(init.body))
      return Response.json(ads)
    }
    return Response.json({})
  })
  const send = (path: string, body?: BodyInit, headers = {}) => demo.fetch(new Request(urls.staff + path, {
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
    [{ email: 'new@custom.org' }, 409, 'no-account'],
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
  assert.equal(writes[0].path, '/storage/v1/object/demo-ads/' + uploaded.id.split('/').pop())
  assert.equal((await post({ id: uploaded.id, name: 'C' })).status, 204)
  assert.equal((await list())[1].name, 'C')
  assert.equal((await post({ id: uploaded.id, remove: '1' })).status, 204)
  assert.equal((await list()).length, 1)
  assert.equal((await post({ id: '', name: 'Fake', file: new File(['<html>'], 'x.png', { type: 'image/png' }) })).status, 415)
})
