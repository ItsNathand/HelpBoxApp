import { verifySupabaseAccessToken } from '../../clients/backend/src/supabase.ts'
import { urls, clientConfig } from './config.ts'

type Agent = {
  id: string
  email: string
  email_confirmed_at?: string
  app_metadata: { staff?: boolean; superstaff?: boolean; staff_name?: string }
}

const users = '/auth/v1/admin/users'
const storage = '/storage/v1/object/'
const manifest = 'demo-ads/list.json'
const error = (status: number) => new Response(null, { status })
const json = (value: unknown) => Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } })

export async function management(request: Request, env: Env, url: URL) {
  const key = env.SUPABASE_SECRET_KEY
  async function api(path: string, method = 'GET', body?: BodyInit, type = 'application/json') {
    const response = await fetch(new URL(path, env.SUPABASE_URL), {
      method, body, redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': type },
    })
    if (!response.ok) throw new Error('Management API ' + response.status)
    return response
  }
  const readAds = async () => (await api(storage + 'authenticated/' + manifest)).json<typeof clientConfig.waitingAds>()
  if (request.method === 'GET' && url.pathname === '/waiting-ads') return json(await readAds())
  const image = url.pathname.match(/^\/waiting-ads\/([a-f0-9-]{36}\.(?:png|jpeg|webp))$/)
  if (request.method === 'GET' && image) {
    const file = await api(storage + 'authenticated/demo-ads/' + image[1])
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
  if (url.pathname === '/manage/staff') {
    const roster: Agent[] = []
    for (let page = 1; ; page++) {
      const result = await (await api(users + '?per_page=100&page=' + page)).json<{ users: Agent[] }>()
      roster.push(...result.users)
      if (result.users.length < 100) break
    }
    if (get) return json(roster.filter(u => u.app_metadata.staff === true).map(u => ({
      id: u.id, name: u.app_metadata.staff_name || u.email, email: u.email, self: u.id === agent.id,
    })))
    const { id, email, name, remove } = await request.json<{ id?: string; email?: string; name?: string; remove?: boolean }>()
    const member = roster.find(u => id ? u.id === id : u.email?.toLowerCase() === email?.trim().toLowerCase())
    if (!member?.email_confirmed_at || member.id === agent.id || member.app_metadata.superstaff) return error(409)
    if (Boolean(id) !== (member.app_metadata.staff === true) || (!id && remove)) return error(409)
    if (!remove && (!name?.trim() || name.length > 80)) return error(400)
    await api(users + '/' + member.id, 'PUT', JSON.stringify({ app_metadata: {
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
  if (form.has('remove')) {
    if (index < 0) return error(400)
    ads.splice(index, 1)
  } else {
    const name = String(form.get('name') || '').trim()
    if (!name || name.length > 100) return error(400)
    const file = form.get('file')
    let src = ads[index]?.src
    if (file instanceof File && file.size) {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5242880) return error(415)
      const filename = crypto.randomUUID() + '.' + file.type.slice(6)
      await api(storage + 'demo-ads/' + filename, 'POST', await file.arrayBuffer(), file.type)
      src = '/waiting-ads/' + filename
    }
    if (!src) return error(400)
    ads[index < 0 ? ads.length : index] = { src, alt: { en: name, fr: name, es: name, de: name, pl: name } }
  }
  await api(storage + manifest, 'PUT', JSON.stringify(ads))
  return error(204)
}
