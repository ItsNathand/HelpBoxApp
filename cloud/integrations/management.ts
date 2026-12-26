import { languages, maxDevices, verifySupabaseAccessToken } from '../clients/backend/src/supabase.ts'
import type { AppConfig } from '../clients/webclient/src/schema.ts'
import type { Site } from './site.ts'
import { matchesType } from './file-signature.ts'

type Agent = {
  id: string
  email: string
  email_confirmed_at?: string
  invited_at?: string
  app_metadata: { staff?: boolean; superstaff?: boolean; staff_name?: string }
  user_metadata?: { language?: string }
}

const users = '/auth/v1/admin/users'
const storage = '/storage/v1/object/'
// Demo came first, so its ads sit at the top of the bucket. Other sites have a folder each.
const adsFolder = (site: Site) => site.id === 'demo' ? 'demo-ads/' : 'demo-ads/' + site.id + '/'
const error = (status: number) => new Response(null, { status })
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })
const refuse = (reason: string, status = 409) => json({ error: reason }, status)

export async function management(site: Site, request: Request, env: Env, url: URL) {
  const { urls } = site
  const folder = adsFolder(site)
  const manifest = folder + 'list.json'
  const key = env.SUPABASE_SECRET_KEY
  async function api(path: string, method = 'GET', body?: BodyInit, type = 'application/json') {
    const response = await fetch(new URL(path, env.SUPABASE_URL), {
      method, body, redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': type },
    })
    if (!response.ok) throw new Error('Management API ' + response.status)
    return response
  }
  // Creates a confirmed account. The SuperStaff member hands over the password.
  async function createStaff(email: string, password: string, name: string) {
    const response = await fetch(new URL(users, env.SUPABASE_URL), {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, email_confirm: true, app_metadata: { staff: true, superstaff: false, staff_name: name } }),
    })
    if (response.ok) return error(201)
    const { error_code: code } = await response.json<{ error_code?: string }>().catch(() => ({ error_code: undefined }))
    if (code === 'email_exists' || code === 'user_already_exists') return refuse('account-exists')
    if (code === 'weak_password') return refuse('weak-password', 400)
    if (code === 'email_address_invalid' || code === 'validation_failed') return refuse('invalid-email', 400)
    throw new Error('Management API ' + response.status)
  }
  // Supabase sends the email. Its link opens the page where the person chooses a password.
  async function sendEmail(kind: 'invite' | 'recover', email: string, language?: string): Promise<{ id?: string; refused?: Response }> {
    const target = new URL('/auth/v1/' + kind, env.SUPABASE_URL)
    target.searchParams.set('redirect_to', urls.staff + '/')
    const response = await fetch(target, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, ...(language ? { data: { language } } : {}) }),
    })
    const result = await response.json<{ id?: string; error_code?: string }>().catch(() => ({} as { id?: string; error_code?: string }))
    if (response.ok) return { id: result.id }
    if (response.status === 429) return { refused: refuse('email-limit', 429) }
    if (result.error_code === 'email_address_not_authorized') return { refused: refuse('email-not-set-up') }
    if (result.error_code === 'email_address_invalid' || result.error_code === 'validation_failed') return { refused: refuse('invalid-email', 400) }
    console.error('Invitation email failed', response.status, result.error_code)
    return { refused: refuse('email-failed', 502) }
  }
  // Only a list that does not exist yet falls back to the site's own ads. Any other
  // failure must stop here, or the next change would overwrite the saved list.
  let saved = true
  async function readAds(): Promise<NonNullable<AppConfig['waitingAds']>> {
    const response = await fetch(new URL(storage + 'authenticated/' + manifest, env.SUPABASE_URL), {
      redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}) },
    })
    if (response.ok) return response.json()
    const reason = await response.json<{ statusCode?: string; error?: string }>().catch(() => undefined)
    if (response.status !== 404 && reason?.statusCode !== '404') throw new Error('Management API ' + response.status)
    saved = false
    return [...site.client.waitingAds ?? []]
  }
  if (request.method === 'GET' && url.pathname === '/waiting-ads') return json(await readAds())
  const image = url.pathname.match(/^\/waiting-ads\/([a-f0-9-]{36}\.(?:png|jpeg|webp))$/)
  if (request.method === 'GET' && image) {
    const file = await api(storage + 'authenticated/' + folder + image[1])
    return new Response(file.body, { headers: {
      'Content-Type': 'image/' + image[1].split('.')[1], 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600',
    } })
  }
  if (url.origin !== urls.staff || !['GET', 'POST'].includes(request.method)) return error(404)
  if (request.method === 'POST' && request.headers.get('Origin') !== urls.staff) return error(403)
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-helpbox-staff=([^;]+)/)?.[1]
  if (!token) return error(401)
  const agent = await verifySupabaseAccessToken(env, token)
  if (!agent) return error(agent === undefined ? 503 : 401)
  if (!agent.superstaff) return error(403)
  const get = request.method === 'GET'
  if (url.pathname === '/manage') return get ? json({ superstaff: true }) : error(405)
  if (Object.keys(agent.devices).length > maxDevices) return refuse('too-many-devices')
  if (url.pathname === '/manage/staff') {
    const roster: Agent[] = []
    for (let page = 1; ; page++) {
      const result = await (await api(users + '?per_page=100&page=' + page)).json<{ users: Agent[] }>()
      roster.push(...result.users)
      if (result.users.length < 100) break
    }
    if (get) return json(roster.filter(u => u.app_metadata.staff === true).map(u => ({
      id: u.id, name: u.app_metadata.staff_name || u.email, email: u.email, self: u.id === agent.id, pending: !u.email_confirmed_at,
      language: languages.find(l => l === u.user_metadata?.language) ?? 'en',
    })))
    const { id, email: address, name, remove, password, language: chosen } = await request.json<{ id?: string; email?: string; name?: string; remove?: boolean; password?: string; language?: string }>()
    const language = languages.find(l => l === chosen)
    const email = address?.trim().toLowerCase()
    const member = roster.find(u => id ? u.id === id : u.email?.toLowerCase() === email)
    if (!id && !remove) {
      if (!name?.trim() || name.length > 80) return error(400)
      if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return refuse('invalid-email', 400)
      if (!member) {
        if (!password) {
          const { id: invited, refused } = await sendEmail('invite', email, language)
          if (refused) return refused
          await api(users + '/' + invited, 'PUT', JSON.stringify({ app_metadata: { staff: true, superstaff: false, staff_name: name.trim() } }))
          return error(202)
        }
        // bcrypt, used by Supabase Auth, accepts at most 72 bytes.
        if (password.length < 8 || new TextEncoder().encode(password).length > 72) return refuse('weak-password', 400)
        return createStaff(email, password, name.trim())
      }
      // Adding someone again who has not accepted yet sends a new invitation.
      const waiting = !member.email_confirmed_at && Boolean(member.invited_at) && !password
      if (member.app_metadata.staff === true && !waiting) return refuse('already-staff')
      if (waiting || (member.invited_at && !password)) {
        // Supabase only takes the language of a first invitation, so save it before sending.
        if (language) await api(users + '/' + member.id, 'PUT', JSON.stringify({ user_metadata: { language } }))
        // An invited person may never have chosen a password, so email a link to set one.
        const { refused } = await sendEmail(waiting ? 'invite' : 'recover', email)
        if (refused) return refused
        await api(users + '/' + member.id, 'PUT', JSON.stringify({ app_metadata: { ...member.app_metadata, staff: true, superstaff: false, staff_name: name.trim() } }))
        return error(202)
      }
      // Whoever registered an unconfirmed address may not own it.
      if (!member.email_confirmed_at) return refuse('unconfirmed')
      // Never ignore a typed password or overwrite the account's own one.
      if (password) return refuse('account-exists')
    }
    // An invitation that was not accepted yet can still be renamed or withdrawn.
    if (!member || !(member.email_confirmed_at || (id && member.invited_at)) || member.id === agent.id || member.app_metadata.superstaff) return error(409)
    if (Boolean(id) !== (member.app_metadata.staff === true) || (!id && remove)) return error(409)
    if (!remove && (!name?.trim() || name.length > 80)) return error(400)
    await api(users + '/' + member.id, 'PUT', JSON.stringify({ ...(language && !remove ? { user_metadata: { language } } : {}), app_metadata: {
      ...member.app_metadata, staff: !remove, superstaff: false, staff_name: remove ? null : name?.trim(),
    } }))
    return error(204)
  }
  if (url.pathname !== '/manage/ads') return error(404)
  const ads = await readAds()
  if (get) return json(ads.map(ad => ({ id: ad.src, name: ad.alt.en })))
  if (Number(request.headers.get('Content-Length') || Infinity) > 5300000) return error(413)
  const form = await request.formData()
  const id = form.get('id')
  const index = ads.findIndex(ad => ad.src === id)
  if (id && index < 0) return error(409)
  const previous = ads[index]?.src
  if (form.has('remove')) {
    if (index < 0) return error(400)
    ads.splice(index, 1)
  } else {
    const name = String(form.get('name') || '').trim()
    if (!name || name.length > 100) return error(400)
    const file = form.get('file')
    let src = previous
    if (file instanceof File && file.size) {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5242880) return error(415)
      const bytes = await file.arrayBuffer()
      if (!matchesType(bytes, file.type)) return error(415)
      const filename = crypto.randomUUID() + '.' + file.type.slice(6)
      await api(storage + folder + filename, 'POST', bytes, file.type)
      src = '/waiting-ads/' + filename
    }
    if (!src) return error(400)
    ads[index < 0 ? ads.length : index] = { src, alt: { en: name, fr: name, es: name, de: name, pl: name } }
  }
  await api(storage + manifest, saved ? 'PUT' : 'POST', JSON.stringify(ads))
  // Delete the image only once the saved list no longer uses it.
  if (previous?.startsWith('/waiting-ads/') && !ads.some(ad => ad.src === previous)) {
    await api(storage + folder + previous.slice('/waiting-ads/'.length), 'DELETE')
      .catch(() => console.error('Unused ad image was not deleted'))
  }
  return error(204)
}
