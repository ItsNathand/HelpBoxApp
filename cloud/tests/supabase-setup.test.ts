import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authSettings, migrate, projectApi } from '../backend/supabase/setup.ts'
import { site, sites } from './site.ts'
import type { Site } from '../backend/src/sites/site.ts'

const all = await Promise.all(sites.map(async name => (await import(`../integrations/${name}/config.ts`)).site as Site))

test('migrations run once, and never on a project that holds something else', async t => {
  const state = { tracked: false, tables: [] as string[], versions: [] as string[] }
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.supabase.com/v1/projects/project/database/query')
    const { query } = JSON.parse(String(init.body))
    if (query.startsWith('begin;')) {
      assert.match(query, /commit;$/)
      state.tracked = true
      state.versions.push(/values \('(\d+)'/.exec(query)![1])
      return Response.json([])
    }
    return Response.json(query.includes('to_regclass') ? [state] : state.versions.map(version => ({ version })))
  })
  const api = projectApi('project', 'token')
  state.tables = ['customers']
  await assert.rejects(migrate(api), /already has tables \(customers\)/)
  assert.deepEqual(state.versions, [])
  state.tables = []
  assert.ok((await migrate(api)).includes('20261226170000_calls.sql'))
  state.tables = ['Call']
  assert.deepEqual(await migrate(api), [])
})

test('a token from another account is explained', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }))
  await assert.rejects(migrate(projectApi('project', 'token')), /cannot manage project/)
})

test('a new project gets its own addresses, and a shared one keeps those of its first site', () => {
  const own = authSettings(site, { site_url: 'http://localhost:3000', uri_allow_list: '', smtp_host: 'smtp.example' }, all)
  assert.equal(own.site_url, site.urls.client)
  assert.equal(own.uri_allow_list, site.urls.staff + '/')
  assert.equal(own.disable_signup, true)
  assert.ok(String(own.mailer_templates_invite_content).includes(site.urls.client + '/assets/'))

  const demo = all[0].urls
  const before = { site_url: demo.client, uri_allow_list: demo.staff + '/', smtp_host: 'smtp.example' }
  const shared = authSettings(site, before, all)
  assert.equal(shared.site_url, demo.client)
  assert.deepEqual(String(shared.uri_allow_list).split(','), [...new Set([demo.staff + '/', site.urls.staff + '/'])])
  assert.ok(String(shared.mailer_templates_invite_content).includes(demo.client + '/assets/'))
  assert.deepEqual(authSettings(site, { ...before, ...shared }, all), shared)
  // Without an email sender, Supabase refuses the emails and would refuse the rest with them.
  assert.ok(!Object.keys(authSettings(site, {}, all)).some(key => key.startsWith('mailer_')))
})
