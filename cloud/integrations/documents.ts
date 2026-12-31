import { callStatus, roomService } from '../backend/src/queue.ts'
import type { Site } from './site.ts'
import { matchesType } from './file-signature.ts'

const bucket = 'calls'
const extensions = new Map([
  ['image/png', 'png'], ['image/jpeg', 'jpg'], ['image/webp', 'webp'], ['application/pdf', 'pdf'],
])
const objectName = /^[a-f0-9-]{36}_[a-zA-Z0-9_-]{1,90}\.(png|jpg|webp|pdf)$/
const limit = 10 * 1024 * 1024

// The database decides what has expired: see expired_call_files in backend/supabase/migrations.
// It covers every site, so it does not matter which one runs first.
export async function deleteExpiredDocuments(env: Env) {
  const key = env.SUPABASE_SECRET_KEY
  const send = async (path: string, method: string, body: unknown) => {
    const response = await fetch(new URL(path, env.SUPABASE_URL), {
      method, redirect: 'manual', signal: AbortSignal.timeout(15000), body: JSON.stringify(body),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': 'application/json' },
    })
    if (!response.ok) throw new Error('Document cleanup failed with HTTP ' + response.status)
    return response
  }
  const expired = await (await send('/rest/v1/rpc/expired_call_files', 'POST', {})).json<string[]>()
  if (expired.length) await send('/storage/v1/object/' + bucket, 'DELETE', { prefixes: expired })
}

export async function documents({ urls }: Site, request: Request, env: Env, room: string, role?: string, identity?: string) {
  const url = new URL(request.url)
  const upload = request.method === 'POST' && url.origin === urls.client && role === 'client'
  const read = request.method === 'GET' && url.origin === urls.staff && role === 'agent'
  if (!identity || (!upload && !read)) return new Response(null, { status: 403 })

  const key = env.SUPABASE_SECRET_KEY
  const headers = new Headers({ apikey: key })
  if (key.startsWith('eyJ')) headers.set('Authorization', 'Bearer ' + key)
  const root = env.SUPABASE_URL + '/storage/v1/object/'
  const path = bucket + '/' + room + '/'
  const unavailable = () => new Response(null, { status: 503 })
  try {
    if (!(await callStatus(env, room)).active) return new Response(null, { status: 410 })
    async function list() {
      const result = await fetch(root + 'list/' + bucket, {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(6000),
        headers: { ...Object.fromEntries(headers), 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: room + '/', limit: 5, sortBy: { column: 'created_at', order: 'desc' } }),
      })
      if (!result.ok) throw Error()
      const files = await result.json() as { name: string }[]
      return files.map(f => f.name).filter(name => objectName.test(name))
    }
    if (upload) {
      const ext = extensions.get(request.headers.get('Content-Type') || '')
      if (!ext) return new Response(null, { status: 415 })
      const size = Number(request.headers.get('Content-Length'))
      if (!Number.isInteger(size) || size <= 0 || size > limit || !request.body) {
        return new Response(null, { status: 413 })
      }
      if ((await list()).length >= 5) return new Response(null, { status: 409 })
      const type = request.headers.get('Content-Type')!
      const bytes = await request.arrayBuffer()
      if (bytes.byteLength > limit) return new Response(null, { status: 413 })
      if (!matchesType(bytes, type)) return new Response(null, { status: 415 })
      const stem = decodeURIComponent(request.headers.get('X-File-Name') || '').replace(/\.[^.]*$/, '')
        .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 90)
      const name = crypto.randomUUID() + '_' + (stem || 'document') + '.' + ext
      headers.set('Content-Type', type)
      const result = await fetch(root + path + name, {
        method: 'POST', redirect: 'manual', headers, body: bytes, signal: AbortSignal.timeout(30000),
      })
      return result.ok ? new Response(null, { status: 201 }) : unavailable()
    }

    // Only the agent who actually joined this room can retrieve its documents.
    const participants = await roomService(env).listParticipants(room)
    if (!participants.some(p => p.identity === identity && p.attributes.role === 'agent')) {
      return new Response(null, { status: 403 })
    }
    const name = url.searchParams.get('file')
    if (name !== null) {
      if (!objectName.test(name)) return new Response(null, { status: 400 })
      const result = await fetch(root + 'authenticated/' + path + name, {
        headers, redirect: 'manual', signal: AbortSignal.timeout(30000),
      })
      if (!result.ok) return unavailable()
      return new Response(result.body, { headers: {
        'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment',
        'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      } })
    }
    return Response.json(await list(), {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch {
    return unavailable()
  }
}
