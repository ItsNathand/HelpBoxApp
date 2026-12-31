import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { site } from '../../integrations/demo/config.ts'
import { emailSettings } from './emails.ts'

// Publishes the account emails to Supabase. Only email subjects, templates and
// notification switches change. The previous ones are saved first.
const token = process.env.SUPABASE_ACCESS_TOKEN
if (!token) {
  console.error('Set SUPABASE_ACCESS_TOKEN first. Create one at https://supabase.com/dashboard/account/tokens')
  process.exit(1)
}
const wrangler = await readFile(new URL('../../integrations/demo/wrangler.jsonc', import.meta.url), 'utf8')
const project = wrangler.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
if (!project) throw new Error('No Supabase project in wrangler.jsonc')

async function config(changes?: unknown) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${project}/config/auth`, {
    ...(changes ? { method: 'PATCH', body: JSON.stringify(changes) } : {}), signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  })
  if (!response.ok) throw new Error(`Supabase answered ${response.status}: ${await response.text()}`)
  return await response.json() as Record<string, unknown>
}

const settings = emailSettings()
const before = await config()
const folder = new URL('.backups/', import.meta.url)
await mkdir(folder, { recursive: true })
const backup = new URL(`emails-${new Date().toISOString().replaceAll(':', '-')}.json`, folder)
await writeFile(backup, JSON.stringify(Object.fromEntries(Object.keys(settings).map(key => [key, before[key]])), null, 2))

await config(settings)
const after = await config()
const unsaved = Object.keys(settings).filter(key => after[key] !== settings[key])
if (unsaved.length) throw new Error('Supabase did not save: ' + unsaved.join(', '))
console.log(`Published. The previous emails are in ${backup.pathname}`)

if (!after.smtp_host) console.warn('Custom SMTP is off, so only project members receive emails.')
const allowed = String(after.uri_allow_list || '').split(',').map(url => url.trim())
if (!allowed.some(url => url.startsWith(site.urls.staff)) && !String(after.site_url).startsWith(site.urls.staff)) {
  console.warn(`Add ${site.urls.staff}/ to the redirect URLs (Authentication, URL Configuration).`)
}
