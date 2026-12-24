import { test } from 'node:test'
import assert from 'node:assert/strict'
import demo from '../integrations/demo/worker.ts'
import { urls } from '../integrations/demo/config.ts'
import { matchesType } from '../integrations/demo/file-signature.ts'
import { checkSupabaseConnection, verifySupabaseAccessToken } from '../clients/backend/src/supabase.ts'

const env = { SUPABASE_URL: 'https://auth.invalid', SUPABASE_SECRET_KEY: 'sb_secret_test' } as Env

test('public writes are rate limited per address before reaching any service', async t => {
  const fetched = t.mock.method(globalThis, 'fetch', async () => new Response())
  const keys: string[] = []
  const limits = { ...env, PUBLIC_WRITES: { limit: async ({ key }: { key: string }) => { keys.push(key); return { success: false } } } }
  for (const url of [urls.client + '/token', 'https://box.demo.helpbox.live/calls', urls.client + '/documents']) {
    const response = await demo.fetch(new Request(url, { method: 'POST', headers: { 'CF-Connecting-IP': '192.0.2.1' } }), limits as never, {} as ExecutionContext)
    assert.equal(response.status, 429)
    assert.equal(response.headers.get('Retry-After'), '60')
  }
  assert.deepEqual(keys, ['/token:192.0.2.1', '/token:192.0.2.1', '/documents:192.0.2.1'])
  assert.equal(fetched.mock.callCount(), 0)
})

test('banned staff are refused and secret keys are never sent as bearer tokens', async t => {
  let banned: string | undefined
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.redirect, 'manual')
    if (String(url).endsWith('/rest/v1/')) {
      assert.equal(new Headers(init.headers).get('Authorization'), null)
      return new Response('{}')
    }
    return Response.json({ id: 'agent', email_confirmed_at: '2026-01-01', banned_until: banned, app_metadata: { staff: true } })
  })
  assert.equal(await checkSupabaseConnection(env), true)
  assert.equal((await verifySupabaseAccessToken(env, 'token'))?.id, 'agent')
  banned = '2020-01-01T00:00:00Z'
  assert.equal((await verifySupabaseAccessToken(env, 'token'))?.id, 'agent')
  banned = '2999-01-01T00:00:00Z'
  assert.equal(await verifySupabaseAccessToken(env, 'token'), null)
})

test('uploads must match their declared type', () => {
  const bytes = (text: string) => Uint8Array.from(text, c => c.charCodeAt(0)).buffer
  assert.ok(matchesType(bytes('%PDF-1.7'), 'application/pdf'))
  assert.ok(matchesType(bytes('\x89PNG\r\n\x1a\n'), 'image/png'))
  assert.ok(matchesType(bytes('\xff\xd8\xff\xe0'), 'image/jpeg'))
  assert.ok(matchesType(bytes('RIFF1234WEBPVP8 '), 'image/webp'))
  assert.ok(!matchesType(bytes('<html>'), 'application/pdf'))
  assert.ok(!matchesType(bytes('%PDF-1.7'), 'image/png'))
  assert.ok(!matchesType(bytes(''), 'image/png'))
})
