import { answeredBy, saveCall } from './call-history.ts'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { agentLeft, callStatus, demoRoomOptions, roomService, roomStillWaiting, waitingCalls, waitingClient } from './queue.ts'
import { AccessToken, DataPacket_Kind, RoomConfiguration } from 'livekit-server-sdk'
import { pickLanguage } from '../../clients/webclient/src/language.ts'
import { answeredTopic, createRoomCodec } from '../../clients/webclient/src/rooms.ts'
import { acceptInvitation, checkSupabaseConnection, deviceOf, languages, revokeStaffSession, saveLanguage, updateStaff, verifySupabaseAccessToken } from './supabase.ts'

type TokenRequest = {
  role: 'client' | 'agent'
  room: string
  name?: string
  hasRoomName: boolean
  answersCall: boolean
  resumesCall: boolean
}

type TokenRoleResult = { value: 'client' | 'agent' } | { error: string; status: 400 }
type TokenRequestResult = { value: TokenRequest } | { error: string; status: 400 }

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseTokenRole(body: Record<string, unknown>): TokenRoleResult {
  const role = 'role' in body ? body.role : 'client'
  if (role !== 'client' && role !== 'agent') return { error: 'Invalid participant role', status: 400 }
  return { value: role }
}

function parseTokenRequest(
  body: Record<string, unknown>,
  role: 'client' | 'agent',
  codecs: Map<string, ReturnType<typeof createRoomCodec>>,
  defaultRoomPrefix: string | undefined,
): TokenRequestResult {
  const requestedPrefix = 'room_prefix' in body ? body.room_prefix : defaultRoomPrefix
  const rooms = typeof requestedPrefix === 'string' ? codecs.get(requestedPrefix) : undefined
  if (!rooms) return { error: 'Invalid room prefix', status: 400 }

  const hasRoomName = 'room_name' in body
  const room = hasRoomName ? body.room_name : rooms.create()
  if (typeof room !== 'string' || !rooms.isRoom(room)) {
    return { error: 'Use the room_name returned when the session was created', status: 400 }
  }

  const name = 'participant_name' in body ? body.participant_name : undefined
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 80)) {
    return { error: 'participant_name must contain 1 to 80 characters', status: 400 }
  }

  return {
    value: {
      role,
      room,
      name: name?.trim(),
      hasRoomName,
      answersCall: 'answer' in body && body.answer === true,
      resumesCall: 'resume' in body && body.resume === true,
    },
  }
}

export type StaffPolicy = { origin: string }

const sessionCookie = '__Host-helpbox-staff'
const sessionOptions = { httpOnly: true, secure: true, sameSite: 'Strict', path: '/' } as const

function fromStaff(request: Request, policy: StaffPolicy) {
  const origin = request.headers.get('Origin')
  const site = request.headers.get('Sec-Fetch-Site')
  return new URL(request.url).origin === policy.origin && (!site || site === 'same-origin')
    && (origin === policy.origin || (origin === null && request.method === 'GET'))
}

export function createTokenApp(roomPrefix: string | string[], staff?: StaffPolicy) {
  const queueEnabled = staff !== undefined
  const app = new Hono<{ Bindings: Env }>()
  const roomPrefixes = Array.isArray(roomPrefix) ? roomPrefix : [roomPrefix]
  if (roomPrefixes.length === 0) throw new Error('At least one room prefix is required')
  const codecs = new Map(roomPrefixes.map(prefix => [prefix, createRoomCodec(prefix)]))
  const defaultRoomPrefix = roomPrefixes[0]

  app.get('/', (c) => c.json({ status: 'Backend online' }))

  app.get('/health/supabase', async (c) => {
    const connected = await checkSupabaseConnection(c.env)
    return c.json({ status: connected ? 'connected' : 'unavailable' }, connected ? 200 : 503)
  })

  if (queueEnabled) {
    const { isRoom } = createRoomCodec(defaultRoomPrefix)
    app.on(['GET', 'POST', 'PUT', 'DELETE'], '/staff-session', async c => {
      c.header('Cache-Control', 'private, no-store')
      if (!fromStaff(c.req.raw, staff)) return c.body(null, 403)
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
      if (!fromStaff(c.req.raw, staff)) return c.body(null, 403)
      const token = getCookie(c, sessionCookie)
      if (!token) return c.body(null, 401)
      const agent = await verifySupabaseAccessToken(c.env, token)
      if (agent === undefined) return c.body(null, 503)
      if (!agent) return c.body(null, 401)
      if (agent.away) return c.json({ calls: [], away: true })
      try {
        return c.json({ calls: await waitingCalls(c.env, isRoom, defaultRoomPrefix) })
      } catch {
        return c.json({ error: 'Queue unavailable' }, 503)
      }
    })
  }

  if (!queueEnabled) app.use('/token', cors({
    allowMethods: ['POST'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }))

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
    const roleResult = parseTokenRole(body)
    if ('error' in roleResult) return c.json({ error: roleResult.error }, roleResult.status)
    const role = roleResult.value

    let agentId: string | undefined
    let away = false
    if (role === 'agent') {
      if (staff && !fromStaff(c.req.raw, staff)) return c.body(null, 403)
      const accessToken = staff ? getCookie(c, sessionCookie) : c.req.header('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!accessToken) return c.body(null, 401)
      const agent = await verifySupabaseAccessToken(c.env, accessToken)
      if (agent === undefined) return c.body(null, 503)
      if (!agent) {
        return c.json({ error: 'A valid staff session is required' }, 401)
      }
      agentId = agent.id
      away = agent.away
    }

    const parsed = parseTokenRequest(body, role, codecs, defaultRoomPrefix)
    if ('error' in parsed) return c.json({ error: parsed.error }, parsed.status)
    const { room, name, hasRoomName, answersCall, resumesCall } = parsed.value

    // A new call gets a fresh room; invitations join an existing room in this integration.
    let started = Date.now()
    let elapsedMs: number | undefined
    if (queueEnabled && role === 'client' && hasRoomName) {
      try {
        const status = await callStatus(c.env, room, true)
        if (!status.active) return c.json({ error: 'Call ended', remainingMs: status.remaining }, 410)
        started = status.started
        elapsedMs = Math.max(0, Date.now() - started)
      } catch {
        return c.json({ error: 'Call status unavailable' }, 503)
      }
    }

    if (queueEnabled && role === 'agent') {
      if (!hasRoomName || !(answersCall || resumesCall)) return c.json({ error: 'Answer a waiting call from the queue' }, 400)
      // An agent who became unavailable during a call can still return to it.
      if (away && !resumesCall) return c.json({ error: 'Set your status to available to answer calls' }, 409)
      try {
        const status = await callStatus(c.env, room, resumesCall)
        if (resumesCall) {
          if (!status.active || !agentId || !await answeredBy(c.env, room, agentId) || !await agentLeft(roomService(c.env), room)) {
            return c.json({ error: 'Call no longer available' }, 409)
          }
        } else {
          const listed = (await roomService(c.env).listRooms([room])).find(item => item.name === room)
          if (!status.active || !listed || !roomStillWaiting(listed) || !await waitingClient(roomService(c.env), room)) {
            return c.json({ error: 'Call no longer available' }, 409)
          }
        }
        started = status.started
      } catch {
        return c.json({ error: 'Queue unavailable' }, 503)
      }
    }

    // Reserve the room before the client receives a URL, even if it refreshes
    // before LiveKit finishes connecting. Never recreate an expired invitation.
    if (queueEnabled && role === 'client' && !hasRoomName) {
      try {
        const reserved = await roomService(c.env).createRoom({ name: room, ...demoRoomOptions })
        started = Number(reserved.creationTimeMs) || Date.now()
        elapsedMs = Math.max(0, Date.now() - started)
      } catch {
        return c.json({ error: 'Call service unavailable' }, 503)
      }
    }

    if (queueEnabled) {
      try {
        await Promise.all([
          saveCall(c.env, room, started, agentId),
          // The caller hears the answer now, before the agent's video connects.
          role === 'agent' && answersCall && !resumesCall && roomService(c.env)
            .sendData(room, new Uint8Array(1), DataPacket_Kind.RELIABLE, { topic: answeredTopic }).catch(() => {}),
        ])
      } catch {
        return c.json({ error: 'Call history unavailable' }, 503)
      }
    }

    const token = new AccessToken(c.env.LIVEKIT_API_KEY, c.env.LIVEKIT_API_SECRET, {
      identity: crypto.randomUUID(),
      attributes: queueEnabled ? { role } : undefined,
      name: name?.trim(),
      ttl: '10m',
    })
    if (queueEnabled) token.roomConfig = new RoomConfiguration(demoRoomOptions)
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: queueEnabled })
    return c.json({
      server_url: c.env.LIVEKIT_URL,
      participant_token: await token.toJwt(),
      room_name: room,
      elapsedMs,
    }, 201)
  })

  return app
}
