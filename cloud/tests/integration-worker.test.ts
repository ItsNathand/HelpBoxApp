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
  const asset = await worker.fetch(new Request('https://via.helpbox.live/assets/logo.svg'), env, ctx)
  assert.equal(await asset.text(), 'logo')
  assert.deepEqual(assetPaths, [
    '/client/call/room',
    '/client/index.html',
    '/staff/',
    '/staff/index.html',
    '/client/assets/logo.svg',
  ])
})

test('demo client only accepts the homepage and valid call invitations as pages', async context => {
  const { default: demo } = await import('../integrations/demo/worker.ts')
  const home = 'https://demo.helpbox.live/'
  const env = {
    AGENT_URL: 'https://staff.demo.helpbox.live',
    ASSETS: { async fetch(request: Request) {
      const path = new URL(request.url).pathname
      if (path === '/client/index.html') return Response.redirect('https://demo.helpbox.live/client/', 307)
      return path === '/client/' || path.endsWith('.html') || path.endsWith('.css') ? new Response(path) : new Response(null, { status: 404 })
    } },
  }
  const id = '0b285d20-38ca-42aa-9846-9b03c32f3456'
  Object.assign(env, { LIVEKIT_URL: 'wss://calls.example', LIVEKIT_API_KEY: 'test', LIVEKIT_API_SECRET: 'test-secret-at-least-32-characters-long' })
  let count = 1
  context.mock.method(RoomServiceClient.prototype, 'listRooms', async (names: string[]) => {
    assert.deepEqual(names, ['helpbox-demo-' + id])
    return count < 0 ? [] : [{ name: names[0], numParticipants: count }]
  })
  const get = (path: string, method = 'GET', mode = 'navigate') =>
    demo.fetch(new Request(home + path, { method, headers: { 'Sec-Fetch-Mode': mode } }), env, {} as ExecutionContext)

  for (const path of ['client', 'client/', 'foo?a=b', 'index.html', 'call/', 'call/invalid',
    'call/' + id + '/extra', 'agent/call/' + id, '?room=helpbox-demo-' + id,
    'call/bad?room=helpbox-demo-' + id, 'assets/app.css', 'token', 'staff']) {
    const response = await get(path)
    assert.equal(response.status, 302, path)
    assert.equal(response.headers.get('Location'), home)
  }
  assert.equal((await get('client', 'HEAD')).status, 302)
  assert.equal(await (await get('')).text(), '/client/')
  assert.equal(await (await get('call/' + id)).text(), '/client/')
  const join = () => demo.fetch(new Request(home + 'token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_name: 'helpbox-demo-' + id }),
  }), env, {} as ExecutionContext)
  assert.equal((await join()).status, 201)
  for (count of [0, -1]) {
    const ended = await get('call/' + id)
    assert.equal(ended.status, 302)
    assert.equal(ended.headers.get('Location'), home)
    assert.equal(ended.headers.get('Cache-Control'), 'no-store')
    assert.equal((await join()).status, 410)
  }
  assert.equal(await (await get('assets/app.css', 'GET', 'no-cors')).text(), '/client/assets/app.css')
  const staff = await demo.fetch(new Request(env.AGENT_URL + '/queue'), env, {} as ExecutionContext)
  assert.equal(await staff.text(), '/staff/index.html')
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
