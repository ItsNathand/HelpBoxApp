import { execFileSync } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { supabase, superstaffEmail } from '../src/supabase.ts'
import type { Site } from '../src/sites/site.ts'
import { emailSettings } from './emails.ts'

// Prepares the Supabase project of a site, and moves the site to it. See README.md.
//   npm run supabase:setup -- <site> [project]          prepare and test. Safe to repeat.
//   npm run supabase:setup -- <site> <project> --live   also switch the live site to it.
const sites = ['demo', 'sncf', 'via', 'beta']
const migrations = new URL('migrations/', import.meta.url)
const settingsFile = (id: string) => new URL(`../../integrations/${id}/wrangler.jsonc`, import.meta.url)
const projectIn = (settings: string) => settings.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]

type Settings = Record<string, unknown>

// The Supabase Management API for one project.
export function projectApi(project: string, token: string) {
  async function call<Result>(method: string, path: string, body?: unknown): Promise<Result> {
    const response = await fetch(`https://api.supabase.com/v1/projects/${project}${path}`, {
      method, signal: AbortSignal.timeout(60000), body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    })
    if (response.status === 401 || response.status === 403) throw new Error(`This access token cannot manage project ${project}. Create one with the account that owns it.`)
    if (!response.ok) throw new Error(`Supabase answered ${response.status} to ${method} ${path}: ${await response.text()}`)
    return await response.json() as Result
  }
  return { call, query: <Row>(query: string) => call<Row[]>('POST', '/database/query', { query }) }
}
type Api = ReturnType<typeof projectApi>

// Runs the migrations this project does not have yet.
export async function migrate({ query }: Api) {
  const [{ tracked, tables }] = await query<{ tracked: boolean; tables: string[] }>(`select
    to_regclass('supabase_migrations.schema_migrations') is not null as tracked,
    array(select tablename::text from pg_tables where schemaname = 'public') as tables`)
  const done = tracked ? (await query<{ version: string }>('select version from supabase_migrations.schema_migrations')).map(row => row.version) : []
  const files = (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()
  if (!done.includes(files[0].split('_')[0]) && tables.length) {
    throw new Error(`This project already has tables (${tables.join(', ')}). Use an empty project.`)
  }
  const missing = files.filter(name => !done.includes(name.split('_')[0]))
  for (const file of missing) {
    const [, version, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
    await query(`begin;
set local lock_timeout = '5s';
${await readFile(new URL(file, migrations), 'utf8')}
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}');
commit;`)
  }
  return missing
}

// Several sites can share a project. The first one owns its address and emails.
export function authSettings(site: Site, before: Settings, all: Site[]): Settings {
  const shared = all.find(other => other.urls.client === before.site_url)
  const owner = shared ?? site
  const returnTo = site.urls.staff + '/'
  const allowed = String(before.uri_allow_list || '').split(',').map(url => url.trim()).filter(Boolean)
  return {
    site_url: owner.urls.client,
    uri_allow_list: [...allowed, ...(allowed.includes(returnTo) ? [] : [returnTo])].join(','),
    disable_signup: true,
    external_anonymous_users_enabled: false,
    security_manual_linking_enabled: false,
    security_sb_forwarded_for_enabled: true,
    password_min_length: 8,
    // Free projects cannot change their emails before they have their own sender.
    ...(before.smtp_host ? emailSettings(owner.urls) : {}),
  }
}

// Changes only what differs, after saving the previous values.
async function configure({ call }: Api, project: string, site: Site, all: Site[]) {
  const before = await call<Settings>('GET', '/config/auth')
  const wanted = authSettings(site, before, all)
  const changed = Object.keys(wanted).filter(key => before[key] !== wanted[key])
  if (changed.length) {
    const folder = new URL('.backups/', import.meta.url)
    await mkdir(folder, { recursive: true })
    const backup = new URL(`${project}-${new Date().toISOString().replaceAll(':', '-')}.json`, folder)
    await writeFile(backup, JSON.stringify(Object.fromEntries(changed.map(key => [key, before[key]])), null, 2))
    await call('PATCH', '/config/auth', Object.fromEntries(changed.map(key => [key, wanted[key]])))
    const after = await call<Settings>('GET', '/config/auth')
    const unsaved = changed.filter(key => after[key] !== wanted[key])
    if (unsaved.length) throw new Error('Supabase did not save: ' + unsaved.join(', '))
  }
  if ((await call<Settings>('GET', '/postgrest')).db_schema !== 'public') await call('PATCH', '/postgrest', { db_schema: 'public' })
  return { changed, smtp: Boolean(before.smtp_host) }
}

// The same credentials the Worker gets. Never print them.
async function credentials({ call }: Api, project: string) {
  const keys = await call<{ type?: string; api_key?: string }[]>('GET', '/api-keys?reveal=true')
  const secret = keys.find(key => key.type === 'secret')?.api_key
  const publishable = keys.find(key => key.type === 'publishable')?.api_key
  if (!secret?.startsWith('sb_secret_') || !publishable) throw new Error('Create a publishable and a secret API key in the project first (Settings, API Keys).')
  const SUPABASE_URL = `https://${project}.supabase.co`
  return { worker: { SUPABASE_URL, SUPABASE_SECRET_KEY: secret }, browser: { SUPABASE_URL, SUPABASE_SECRET_KEY: publishable } }
}
type Credentials = Awaited<ReturnType<typeof credentials>>

// The SuperStaff account adds everyone else, so a new project needs it first.
async function ensureSuperstaff({ query }: Api, { worker }: Credentials, password?: string) {
  const [{ exists }] = await query<{ exists: boolean }>(`select exists (select from auth.users
    where lower(email) = '${superstaffEmail}' and raw_app_meta_data->'superstaff' = 'true'::jsonb) as exists`)
  if (exists) return 'ready'
  if (!password) return 'missing'
  const response = await supabase(worker, '/auth/v1/admin/users', { method: 'POST', json: {
    email: superstaffEmail, password, email_confirm: true, app_metadata: { staff: true, superstaff: true },
  } })
  if (!response.ok) throw new Error('Could not create the SuperStaff account: ' + await response.text())
  return 'created'
}

// Saves and ends a call like the Worker, checks a browser key cannot read it, then removes it.
async function testCall({ query }: Api, { worker, browser }: Credentials, site: Site) {
  const room = site.roomPrefix + crypto.randomUUID()
  const now = new Date().toISOString()
  const rpc = async (name: string, json: object) => {
    const response = await supabase(worker, '/rest/v1/rpc/' + name, { method: 'POST', json })
    if (!response.ok) throw new Error(`Test call: ${name} answered ${response.status} ${await response.text()}`)
  }
  const read = (keys: typeof worker) => supabase(keys, '/rest/v1/Call?select=ended_at&room_name=eq.' + room)
  try {
    await rpc('save_demo_call', { p_room: room, p_started_at: now })
    await rpc('end_demo_calls', { p_rooms: [room], p_ended_at: now })
    const rows = await (await read(worker)).json() as { ended_at?: string }[]
    if (rows.length !== 1 || !rows[0].ended_at) throw new Error('Test call: it was not saved')
    if ((await read(browser)).ok) throw new Error('Test call: browsers can read calls')
  } finally {
    await query(`delete from public."Call" where room_name = '${room}'`)
  }
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()

// Publishes the new address and key together, so the site never runs with only one of them.
async function goLive(id: string, site: Site, project: string, token: string, { worker }: Credentials) {
  if (git('branch', '--show-current') !== id || git('status', '--porcelain')) {
    throw new Error('Go live from the branch ' + id + ', without uncommitted changes: this publishes the code you have here.')
  }
  const file = settingsFile(id)
  const settings = await readFile(file, 'utf8')
  const current = projectIn(settings)!
  if (current !== project) {
    const open = await projectApi(current, token).query<{ count: number }>(`select count(*)::int as count from public."Call"
      where ended_at is null and starts_with(room_name, '${site.roomPrefix}')`).catch(() => undefined)
    if (!open) console.warn('Could not check the current project for calls in progress.')
    else if (open[0].count) throw new Error(`${open[0].count} call(s) in progress. Try again when they have ended.`)
  }
  await writeFile(file, settings.replace(`${current}.supabase.co`, `${project}.supabase.co`))
  const options = { cwd: new URL('./', file), stdio: ['pipe', 'inherit', 'inherit'] as ['pipe', 'inherit', 'inherit'] }
  try {
    execFileSync('npm', ['run', 'build'], options)
    execFileSync('npx', ['wrangler', 'deploy', '--secrets-file', '/dev/stdin'], {
      ...options, input: JSON.stringify({ SUPABASE_SECRET_KEY: worker.SUPABASE_SECRET_KEY }),
    })
  } catch (error) {
    await writeFile(file, settings)
    throw error
  }
  const health = await fetch(site.urls.client + '/health/supabase', { cache: 'no-store' })
  if (!health.ok) throw new Error(`${site.urls.client} cannot reach its new project. Undo with: npx wrangler rollback --name <worker>`)
  console.log(`Live. Now commit and push integrations/${id}/wrangler.jsonc to the branch ${id}, then bring it to beta and main: a deployment without it would use the old project.`)
}

async function main([id, ...rest]: string[]) {
  const live = rest.includes('--live')
  const token = process.env.SUPABASE_ACCESS_TOKEN
  if (!sites.includes(id)) throw new Error('Choose a site: ' + sites.join(', '))
  if (!token) throw new Error('Set SUPABASE_ACCESS_TOKEN first. Create one at https://supabase.com/dashboard/account/tokens')
  const all = await Promise.all(sites.map(async name => (await import(`../../integrations/${name}/config.ts`)).site as Site))
  // Beta has Demo's id, so sites are looked up by folder.
  const site = all[sites.indexOf(id)]
  const given = rest.find(value => !value.startsWith('--'))
  const project = given ?? projectIn(await readFile(settingsFile(id), 'utf8'))
  if (!project || !/^[a-z]{20}$/.test(project)) throw new Error('Give the project ID, as in https://<project>.supabase.co')
  if (live && !given) throw new Error('Give the project ID to go live.')

  const api = projectApi(project, token)
  const applied = await migrate(api)
  console.log('Database:', applied.length ? 'applied ' + applied.join(', ') : 'up to date')
  const { changed, smtp } = await configure(api, project, site, all)
  console.log(smtp ? 'Settings and emails:' : 'Settings:', changed.length ? 'changed ' + changed.length : 'up to date')
  const keys = await credentials(api, project)
  const superstaff = await ensureSuperstaff(api, keys, process.env.SUPERSTAFF_PASSWORD)
  console.log('SuperStaff account:', superstaff)
  await testCall(api, keys, site)
  console.log('Test call: saved, private and removed')
  if (!smtp) console.warn('To do: add your email sender (Authentication, Emails, SMTP). Then run this again to publish the account emails. Until then only project members receive any.')
  if (superstaff === 'missing') console.warn('To do: set SUPERSTAFF_PASSWORD and run this again. Nobody can sign in yet.')
  if (!live) return
  if (!smtp || superstaff === 'missing') throw new Error('Finish the steps above before going live.')
  await goLive(id, site, project, token, keys)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
