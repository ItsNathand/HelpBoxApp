import { RoomServiceClient } from 'livekit-server-sdk'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createIntegrationWorker } from '../integrations/worker.ts'

test('one integration worker serves client and staff apps on their configured hosts', async () => {
  const assetPaths: string[] = []
  const worker = createIntegrationWorker('helpbox-via-')
  const env = {
    AGENT_URL: 'https://staff-via.helpbox.live',
    ASSETS: {
      async fetch(request: Request) {
        const path = new URL(request.url).pathname
        assetPaths.push(path)
        if (path.endsWith('/index.html')) return new Response(path)
        if (path.endsWith('/assets/logo.svg')) return new Response('logo')
        return new Response('Not found', { status: 404 })
      },
    },
  }
  const ctx = {} as ExecutionContext

  const client = await worker.fetch(new Request('https://via.helpbox.live/call/room'), env, ctx)
  assert.equal(await client.text(), '/client/index.html')
  const clientAlias = await worker.fetch(new Request('https://via.helpbox.live/client/?source=test'), env, ctx)
  assert.equal(clientAlias.status, 307)
  assert.equal(clientAlias.headers.get('Location'), 'https://via.helpbox.live/?source=test')
  const callAlias = await worker.fetch(new Request('https://via.helpbox.live/client/call/room'), env, ctx)
  assert.equal(callAlias.status, 307)
  assert.equal(callAlias.headers.get('Location'), 'https://via.helpbox.live/call/room')
  const staff = await worker.fetch(new Request('https://staff-via.helpbox.live/'), env, ctx)
  assert.equal(await staff.text(), '/staff/index.html')
  const invalidStaffPath = await worker.fetch(new Request('https://staff-via.helpbox.live/queue', {
    headers: { 'Sec-Fetch-Mode': 'navigate' },
  }), env, ctx)
  assert.equal(invalidStaffPath.status, 302)
  assert.equal(invalidStaffPath.headers.get('Location'), 'https://staff-via.helpbox.live/')
  const validStaffCall = await worker.fetch(new Request('https://staff-via.helpbox.live/call/0b285d20-38ca-42aa-9846-9b03c32f3456', {
    headers: { 'Sec-Fetch-Mode': 'navigate' },
  }), env, ctx)
  assert.equal(await validStaffCall.text(), '/staff/index.html')
  const asset = await worker.fetch(new Request('https://via.helpbox.live/assets/logo.svg'), env, ctx)
  assert.equal(await asset.text(), 'logo')
  assert.deepEqual(assetPaths, [
    '/client/call/room',
    '/client/index.html',
    '/staff/',
    '/staff/index.html',
    '/staff/queue',
    '/staff/call/0b285d20-38ca-42aa-9846-9b03c32f3456',
    '/staff/index.html',
    '/client/assets/logo.svg',
  ])
})

test('demo client accepts the homepage, about, terms and valid call invitations as pages', async context => {
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const home = 'https://demo.helpbox.live/'
  const saves = context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  const env = {
    AGENT_URL: 'https://staff.demo.helpbox.live',
    SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test',
    ASSETS: { async fetch(request: Request) {
      const path = new URL(request.url).pathname
      if (path === '/client/index.html') return Response.redirect('https://demo.helpbox.live/client/', 307)
      return path === '/client/' || path.endsWith('.html') || path.endsWith('.css') ? new Response(path) : new Response(null, { status: 404 })
    } },
  }
  const id = '0b285d20-38ca-42aa-9846-9b03c32f3456'
  Object.assign(env, { LIVEKIT_URL: 'wss://calls.example', LIVEKIT_API_KEY: 'test', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long' })
  let count = 1
  let created = Date.now()
  let metadata = ''
  context.mock.method(RoomServiceClient.prototype, 'listRooms', async (names: string[]) => {
    assert.deepEqual(names, ['helpbox-demo-' + id])
    return count < 0 ? [] : [{ name: names[0], numParticipants: count, creationTimeMs: created, metadata }]
  })
  const get = (path: string, method = 'GET', mode = 'navigate') =>
    demo.fetch(new Request(home + path, { method, headers: { 'Sec-Fetch-Mode': mode } }), env, {} as ExecutionContext)

  for (const path of ['client', 'client/', 'foo?a=b', 'index.html', 'agent/call/' + id,
    '?room=helpbox-demo-' + id, 'assets/app.css', 'token', 'staff']) {
    const response = await get(path)
    assert.equal(response.status, 302, path)
    assert.equal(response.headers.get('Location'), home)
  }
  for (const path of ['call/', 'call/invalid', 'call/' + id + '/extra', 'call/bad?room=helpbox-demo-' + id]) {
    const response = await get(path)
    assert.equal(response.status, 404, path)
    assert.match(response.headers.get('Content-Type')!, /^text\/html/, path)
    assert.match(await response.text(), /<h1>Call not found<br>or expired<\/h1>/, path)
  }
  assert.equal((await get('client', 'HEAD')).status, 302)
  assert.equal(await (await get('')).text(), '/client/')
  assert.equal(await (await get('about')).text(), '/client/')
  assert.equal(await (await get('terms')).text(), '/client/')
  assert.equal(await (await get('help')).text(), '/client/')
  assert.equal(await (await get('fr')).text(), '/client/')
  assert.equal(await (await get('fr/about')).text(), '/client/')
  assert.equal(await (await get('es/terms')).text(), '/client/')
  assert.equal(await (await get('de/help')).text(), '/client/')
  assert.equal(await (await get('call/' + id)).text(), '/client/')
  assert.equal(await (await get('fr/call/' + id)).text(), '/client/')
  const frenchHome = await demo.fetch(new Request(home, {
    headers: { 'Sec-Fetch-Mode': 'navigate', 'Accept-Language': 'fr-FR,fr;q=0.9' },
  }), env, {} as ExecutionContext)
  assert.equal(frenchHome.status, 302)
  assert.equal(frenchHome.headers.get('Location'), home + 'fr')
  const frenchMissing = await get('fr/call/invalid')
  assert.equal(frenchMissing.status, 404)
  assert.match(await frenchMissing.text(), /Appel introuvable/)
  const join = () => demo.fetch(new Request(home + 'token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_name: 'helpbox-demo-' + id }),
  }), env, {} as ExecutionContext)
  assert.equal((await join()).status, 201)
  // A refresh temporarily leaves a reserved room empty. Both the URL and
  // token endpoint must respect the grace period even before room cleanup.
  count = 0
  assert.equal((await get('call/' + id)).status, 200)
  assert.equal((await join()).status, 201)
  assert.equal(saves.mock.callCount(), 2)
  for (const call of saves.mock.calls) {
    const data = JSON.parse(call.arguments[1].body)
    assert.equal(data.p_room, 'helpbox-demo-' + id)
    assert.equal(data.p_started_at, new Date(created).toISOString())
  }
  created -= 31_000
  assert.equal((await get('call/' + id)).status, 200)
  assert.equal((await join()).status, 410)
  metadata = 'departed:' + Date.now()
  assert.equal((await get('call/' + id)).status, 200)
  metadata = 'departed:' + (Date.now() - 30_000)
  assert.equal((await get('call/' + id)).status, 200)
  const expired = await join()
  assert.equal(expired.status, 410)
  assert.ok((await expired.json()).remainingMs > 25_000)
  metadata = 'departed:' + (Date.now() - 60_000)
  assert.equal((await get('call/' + id)).status, 404)
  count = 1
  assert.equal((await get('call/' + id)).status, 200)
  assert.ok((await (await join()).json()).elapsedMs >= 31_000)
  metadata = 'ended:' + (Date.now() - 20_000)
  assert.equal((await get('call/' + id)).status, 200)
  const recent = await join()
  assert.equal(recent.status, 410)
  const { remainingMs } = await recent.json()
  assert.ok(remainingMs > 0 && remainingMs <= 10_000)
  metadata = 'ended:' + (Date.now() - 30_000)
  assert.equal((await get('call/' + id)).status, 404)
  count = -1
  {
    const ended = await get('call/' + id)
    assert.equal(ended.status, 404)
    const html = await ended.text()
    assert.match(html, /<h1>Call not found<br>or expired<\/h1>/)
    assert.match(html, /class="missing-start" href="\/">Start new call/)
    assert.match(html, /class="missing-help" href="\/help"/)
    assert.match(html, /Demo Support Center/)
    assert.match(html, /Help center/)
    assert.equal(ended.headers.get('Cache-Control'), 'private, no-store')
    assert.equal((await join()).status, 410)
  }
  assert.equal(await (await get('assets/app.css', 'GET', 'no-cors')).text(), '/client/assets/app.css')
  assert.equal((await get('assets/app.css', 'GET', 'no-cors')).headers.get('Access-Control-Allow-Origin'), null)
  assert.equal((await get('assets/dm-sans.ttf', 'GET', 'cors')).headers.get('Access-Control-Allow-Origin'), '*')
  const staff = await demo.fetch(new Request(env.AGENT_URL + '/queue', {
    headers: { 'Sec-Fetch-Mode': 'navigate' },
  }), env, {} as ExecutionContext)
  assert.equal(staff.status, 302)
  assert.equal(staff.headers.get('Location'), env.AGENT_URL + '/')
  const malformedStaffCall = await demo.fetch(new Request(env.AGENT_URL + '/call/123'), env, {} as ExecutionContext)
  assert.equal(malformedStaffCall.status, 404)
  assert.match(malformedStaffCall.headers.get('Content-Type')!, /^text\/html/)
  assert.equal(malformedStaffCall.headers.get('Cache-Control'), 'private, no-store')
  const html = await malformedStaffCall.text()
  assert.match(html, /<h1>Call not found<\/h1>/)
  assert.match(html, /<a href="\/">.*Back to call queue/)
  const expiredStaffCall = await demo.fetch(new Request(env.AGENT_URL + '/call/' + id), env, {} as ExecutionContext)
  assert.equal(expiredStaffCall.status, 404)
  assert.equal(await expiredStaffCall.text(), html)
  const fr = await demo.fetch(new Request(env.AGENT_URL + '/call/123', {
    headers: { 'Accept-Language': 'fr-FR,fr;q=0.9' },
  }), env, {} as ExecutionContext)
  assert.match(await fr.text(), /Appel introuvable/)
  const head = await demo.fetch(new Request(env.AGENT_URL + '/call/123', { method: 'HEAD' }), env, {} as ExecutionContext)
  assert.equal(head.status, 404)
  assert.equal(head.body, null)
})

test('box API browser visits redirect to the demo homepage', async () => {
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const response = await demo.fetch(new Request('https://box.demo.helpbox.live/'), {
    AGENT_URL: 'https://staff.demo.helpbox.live',
    ASSETS: { fetch: async () => { throw Error('unexpected asset') } },
  }, {} as ExecutionContext)
  assert.equal(response.status, 302)
  assert.equal(response.headers.get('Location'), 'https://demo.helpbox.live/')
})
