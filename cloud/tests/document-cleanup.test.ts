import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteExpiredDocuments } from '../integrations/demo/documents.ts'

const env = { SUPABASE_URL: 'https://storage.invalid', SUPABASE_SECRET_KEY: 'test' } as Env

test('only documents the database reports as expired are deleted', async t => {
  let expired = ['helpbox-demo-a/old.pdf']
  let status = 200
  const calls: unknown[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    calls.push([init.method, url.pathname, JSON.parse(String(init.body))])
    return url.pathname.includes('/rpc/') ? Response.json(expired, { status }) : Response.json([])
  })
  const lookup = ['POST', '/rest/v1/rpc/expired_call_files', {}]
  await deleteExpiredDocuments(env)
  assert.deepEqual(calls.splice(0), [lookup, ['DELETE', '/storage/v1/object/calls', { prefixes: expired }]])
  expired = []
  await deleteExpiredDocuments(env)
  assert.deepEqual(calls.splice(0), [lookup])
  status = 503
  await assert.rejects(deleteExpiredDocuments(env), /HTTP 503/)
  assert.deepEqual(calls, [lookup])
})
