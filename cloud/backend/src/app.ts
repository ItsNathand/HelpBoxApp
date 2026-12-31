import { answeredBy, saveCall } from './call-history.ts'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { bodyLimit } from 'hono/body-limit'
import { agentLeft, callStatus, roomOptions, roomService, roomStillWaiting, waitingCalls, waitingClient } from './queue.ts'
import { AccessToken, DataPacket_Kind, RoomConfiguration } from 'livekit-server-sdk'
import { pickLanguage } from '../../clients/shared/src/language.ts'
import { answeredTopic, type CallRole, type RoomCodec } from '../../clients/shared/src/rooms.ts'
import { acceptInvitation, checkSupabaseConnection, deviceOf, languages, revokeStaffSession, saveLanguage, updateStaff, verifySupabaseAccessToken } from './supabase.ts'

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseTokenRequest(body: Record<string, unknown>, rooms: RoomCodec) {
  const isNew = !('room_name' in body)
  const room = isNew ? rooms.create() : body.room_name
  if (!rooms.isRoom(room)) return { error: 'Use the room_name returned when the session was created' }

  const name = body.participant_name
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 80)) {
    return { error: 'participant_name must contain 1 to 80 characters' }
  }
  return { value: { room, isNew, name: name?.trim(), answers: body.answer === true, resumes: body.resume === true } }
}

const sessionCookie = '__Host-helpbox-staff'
const sessionOptions = { httpOnly: true, secure: true, sameSite: 'Strict', path: '/' } as const

function fromStaff(request: Request, staffOrigin: string) {
  const origin = request.headers.get('Origin')
  const site = request.headers.get('Sec-Fetch-Site')
  return new URL(request.url).origin === staffOrigin && (!site || site === 'same-origin')
    && (origin === staffOrigin || (origin === null && request.method === 'GET'))
}

// The calls, staff sessions and call tokens of one site.
export function createTokenApp(rooms: RoomCodec, staffOrigin: string) {
  const app = new Hono<{ Bindings: Env }>()

  app.get('/health/supabase', async (c) => {
    const connected = await checkSupabaseConnection(c.env)
    return c.json({ status: connected ? 'connected' : 'unavailable' }, connected ? 200 : 503)
  })

  app.on(['GET', 'POST', 'PUT', 'DELETE'], '/staff-session', async c => {
    c.header('Cache-Control', 'private, no-store')
    if (!fromStaff(c.req.raw, staffOrigin)) return c.body(null, 403)
    const current = getCookie(c, sessionCookie)
    if (c.req.method === 'DELETE') {
      deleteCookie(c, sessionCookie, sessionOptions)
      if (current) {
        const agent = await verifySupabaseAccessToken(c.env, current)
        // Revoke first so a status check in progress cannot list this device again.
        await revokeStaffSession(c.env, current).catch(() => undefined)
        if (agent?.superstaff && agent.device) {
          delete agent.devices[agent.device]
          await updateStaff(c.env, agent.id, { staff_devices: agent.devices }).catch(() => false)
        }
      }
      return c.body(null, 204)
    }
    const login = c.req.method === 'POST'
    const token = login ? c.req.header('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1] : current
    if (!token || token.length > 3800) return c.body(null, 401)
    if (login && c.req.query('invited') === '1') await acceptInvitation(c.env, token).catch(() => undefined)
    const agent = await verifySupabaseAccessToken(c.env, token)
    if (agent === undefined) return c.body(null, 503)
    if (!agent) return c.body(null, 401)
    if (c.req.method === 'PUT') {
      const away = c.req.query('away')
      if (away !== '0' && away !== '1') return c.body(null, 400)
      const saved = await updateStaff(c.env, agent.id, { staff_away: away === '1' }).catch(() => false)
      return c.body(null, saved ? 204 : 503)
    }
    if (login) setCookie(c, sessionCookie, token, sessionOptions)
    // Accounts created in the Supabase dashboard start without a preferred language.
    const spoken = c.req.header('Accept-Language')
    if (login && !agent.language && spoken) {
      await saveLanguage(c.env, agent.id, pickLanguage(spoken.split(','), languages)).catch(() => false)
    }
    if (agent.superstaff) {
      // Signing in again on the same browser replaces its earlier sign-in.
      const replaced = login && current ? deviceOf(current) : undefined
      if (replaced && replaced !== agent.device) delete agent.devices[replaced]
      // Status checks keep this device listed and repair a lost simultaneous write.
      if (agent.recordDevice) await updateStaff(c.env, agent.id, { staff_devices: agent.devices }).catch(() => false)
      c.header('X-Staff-Devices', String(Object.keys(agent.devices).length))
    }
    // Headers only carry ASCII, so names are percent-encoded.
    c.header('X-Staff-Name', encodeURIComponent(agent.name))
    c.header('X-Staff-Away', agent.away ? '1' : '0')
    return c.body(null, 204)
  })

  app.get('/calls', async c => {
    c.header('Cache-Control', 'private, no-store')
    if (!fromStaff(c.req.raw, staffOrigin)) return c.body(null, 403)
    const token = getCookie(c, sessionCookie)
    if (!token) return c.body(null, 401)
    const agent = await verifySupabaseAccessToken(c.env, token)
    if (agent === undefined) return c.body(null, 503)
    if (!agent) return c.body(null, 401)
    if (agent.away) return c.json({ calls: [], away: true })
    try {
      return c.json({ calls: await waitingCalls(c.env, rooms) })
    } catch {
      return c.json({ error: 'Queue unavailable' }, 503)
    }
  })

  app.post('/token', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = c.env
    if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
      return c.json({ error: 'Token service is not configured' }, 503)
    }
    return next()
  }, bodyLimit({
    maxSize: 4096,
    onError: (c) => c.json({ error: 'Request body is too large' }, 413),
  }), async (c) => {
    if (c.req.header('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return c.json({ error: 'Expected application/json' }, 415)
    }
    const body: unknown = await c.req.json().catch(() => null)
    if (!isJsonObject(body)) return c.json({ error: 'Expected a JSON object' }, 400)
    const role = (body.role ?? 'client') as CallRole
    if (role !== 'client' && role !== 'agent') return c.json({ error: 'Invalid participant role' }, 400)

    let agent: Awaited<ReturnType<typeof verifySupabaseAccessToken>>
    if (role === 'agent') {
      if (!fromStaff(c.req.raw, staffOrigin)) return c.body(null, 403)
      const session = getCookie(c, sessionCookie)
      if (!session) return c.body(null, 401)
      agent = await verifySupabaseAccessToken(c.env, session)
      if (agent === undefined) return c.body(null, 503)
      if (!agent) return c.json({ error: 'A valid staff session is required' }, 401)
    }

    const parsed = parseTokenRequest(body, rooms)
    if (!parsed.value) return c.json({ error: parsed.error }, 400)
    const { room, isNew, name, answers, resumes } = parsed.value
    const service = roomService(c.env)
    let started: number
    let elapsedMs: number | undefined

    if (agent) {
      if (isNew || !(answers || resumes)) return c.json({ error: 'Answer a waiting call from the queue' }, 400)
      // An agent who became unavailable during a call can still return to it.
      if (agent.away && !resumes) return c.json({ error: 'Set your status to available to answer calls' }, 409)
      try {
        const status = await callStatus(c.env, room, resumes)
        const listed = !resumes && (await service.listRooms([room])).find(item => item.name === room)
        const free = status.active && (resumes
          ? await answeredBy(c.env, room, agent.id) && await agentLeft(service, room)
          : listed && roomStillWaiting(listed) && await waitingClient(service, room))
        if (!free) return c.json({ error: 'Call no longer available' }, 409)
        started = status.started
      } catch {
        return c.json({ error: 'Queue unavailable' }, 503)
      }
    } else if (isNew) {
      // Reserve the room before the client receives a URL, even if it refreshes
      // before LiveKit finishes connecting. Never recreate an expired invitation.
      try {
        const reserved = await service.createRoom({ name: room, ...roomOptions })
        started = Number(reserved.creationTimeMs) || Date.now()
      } catch {
        return c.json({ error: 'Call service unavailable' }, 503)
      }
      elapsedMs = Math.max(0, Date.now() - started)
    } else {
      try {
        const status = await callStatus(c.env, room, true)
        if (!status.active) return c.json({ error: 'Call ended', remainingMs: status.remaining }, 410)
        started = status.started
      } catch {
        return c.json({ error: 'Call status unavailable' }, 503)
      }
      elapsedMs = Math.max(0, Date.now() - started)
    }

    try {
      await Promise.all([
        saveCall(c.env, room, started, agent?.id),
        // The caller hears the answer now, before the agent's video connects.
        answers && !resumes && agent && service
          .sendData(room, new Uint8Array(1), DataPacket_Kind.RELIABLE, { topic: answeredTopic }).catch(() => {}),
      ])
    } catch {
      return c.json({ error: 'Call history unavailable' }, 503)
    }

    const token = new AccessToken(c.env.LIVEKIT_API_KEY, c.env.LIVEKIT_API_SECRET, {
      identity: crypto.randomUUID(), attributes: { role }, name, ttl: '10m',
    })
    token.roomConfig = new RoomConfiguration(roomOptions)
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true })
    return c.json({
      server_url: c.env.LIVEKIT_URL,
      participant_token: await token.toJwt(),
      room_name: room,
      elapsedMs,
    }, 201)
  })

  return app
}
