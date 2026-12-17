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
