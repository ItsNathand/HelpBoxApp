import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RoomServiceClient } from 'livekit-server-sdk'
import { adsFolder, roomPrefix as prefix, site, title, urls, worker } from './site.ts'

const root = { id: 'root', email: 'root@example.test', email_confirmed_at: '2026-01-01', app_metadata: { staff: true, superstaff: true } }
const ctx = {} as ExecutionContext

const foreign = (prefix === 'helpbox-demo-' ? 'helpbox-via-' : 'helpbox-demo-') + crypto.randomUUID()
const env = {
  AGENT_URL: urls.staff, SUPABASE_URL: 'https://supabase.invalid', SUPABASE_SECRET_KEY: 'sb_secret_test',
  LIVEKIT_URL: 'wss://calls.invalid', LIVEKIT_API_KEY: 'test', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long',
  ASSETS: { fetch: async (request: Request) => new Response(new URL(request.url).pathname) },
} as never
const get = (url: string, headers = {}) => worker.fetch(new Request(url, { headers }), env, ctx)
const staff = { Origin: urls.staff, Cookie: '__Host-helpbox-staff=token' }

test("passengers start saved calls and staff only see this site's queue", async t => {
  const requests: { url: URL; body?: any }[] = []
  const own = prefix + crypto.randomUUID()
  t.mock.method(RoomServiceClient.prototype, 'createRoom', async () => ({}))
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [own, foreign].map(name => ({ name, numParticipants: 0, creationTimeMs: BigInt(Date.now()) })))
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const url = new URL(input)
    requests.push({ url, body: init.body && JSON.parse(String(init.body)) })
    if (url.pathname === '/auth/v1/user') return Response.json(root)
    return url.pathname === '/rest/v1/Call' ? Response.json([{ room_name: own }]) : new Response(null, { status: 204 })
  })
  const started = await worker.fetch(new Request(urls.client + '/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }), env, ctx)
  assert.equal(started.status, 201)
  const { room_name } = await started.json() as { room_name: string }
  assert.ok(room_name.startsWith(prefix))
  assert.equal(requests[0].url.pathname, '/rest/v1/rpc/save_demo_call')
  assert.equal(requests[0].body.p_room, room_name)
  const queue = await get(urls.staff + '/calls', staff)
  assert.deepEqual((await queue.json() as { calls: { room: string }[] }).calls.map(call => call.room), [own])
  assert.equal(requests.at(-1)!.url.searchParams.get('room_name'), `like.${prefix}*`)
  // Staff pages need the session cookie, and the queue is not on the passenger site.
  assert.equal((await get(urls.staff + '/calls', { Origin: urls.staff })).status, 401)
  assert.equal((await get(urls.client + '/calls', staff)).headers.get('Location'), urls.client + '/')
})

// Demo's schedule closes the calls it shares with MVP.
test("the schedule only closes this site's calls", { skip: !worker.scheduled }, async t => {
  const own = prefix + crypto.randomUUID()
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [{ name: own }, { name: foreign }])
  const write = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  await worker.scheduled({ scheduledTime: Date.UTC(2026, 0, 1, 0, 2) } as ScheduledController, env)
  assert.equal(write.mock.callCount(), 1)
  const body = JSON.parse(String((write.mock.calls[0].arguments[1] as RequestInit).body))
  assert.deepEqual([body.p_active, body.p_prefix], [[own], prefix])
})

test("ads are separate, start with the site's own and survive an outage", async t => {
  const writes: string[] = []
  let answer = () => Response.json({ statusCode: '404', error: 'not_found' }, { status: 400 })
  t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit = {}) => {
    const { pathname } = new URL(input)
    if (pathname === '/auth/v1/user') return Response.json(root)
    if (init.method && init.method !== 'GET') { writes.push(init.method + ' ' + pathname); return Response.json({}) }
    assert.equal(pathname, adsFolder.replace('object/', 'object/authenticated/') + 'list.json')
    return answer()
  })
  const add = async () => {
    const form = new FormData()
    form.set('name', 'New')
    form.set('file', new File([Uint8Array.from('\x89PNG\r\n\x1a\n....', c => c.charCodeAt(0))], 'a.png', { type: 'image/png' }))
    const encoded = new Response(form)
    const body = await encoded.arrayBuffer()
    return worker.fetch(new Request(urls.staff + '/manage/ads', { method: 'POST', body, headers: {
      ...staff, 'Content-Type': encoded.headers.get('Content-Type')!, 'Content-Length': String(body.byteLength),
    } }), env, ctx)
  }
  assert.deepEqual(await (await get(urls.client + '/waiting-ads')).json(), site.client.waitingAds ?? [])
  assert.equal((await add()).status, 204)
  assert.match(writes[0], new RegExp(`^POST ${adsFolder}[a-f0-9-]{36}\\.png$`))
  assert.deepEqual(writes.slice(1), [`POST ${adsFolder}list.json`])
  // A failed read must never replace the saved list.
  writes.length = 0
  answer = () => new Response(null, { status: 500 })
  assert.equal((await add()).status, 503)
  assert.deepEqual(writes.filter(w => w.endsWith('list.json')), [])
})

test('pages follow the language and carry the brand', async t => {
  t.mock.method(RoomServiceClient.prototype, 'listRooms', async () => [])
  const french = await get(urls.client + '/', { 'Accept-Language': 'fr-FR' })
  assert.equal(french.headers.get('Location'), urls.client + '/fr')
  assert.equal((await get(urls.client + '/fr/terms')).status, 200)
  const missing = await get(urls.staff + '/call/' + crypto.randomUUID())
  assert.equal(missing.status, 404)
  const html = await missing.text()
  assert.ok(html.includes(`<title>${title}</title>`))
  if (site.client.logo) {
    assert.ok(html.includes(site.client.logo.src))
    assert.doesNotMatch(html, /Demo/)
  }
})
