import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { AccessToken } from 'livekit-server-sdk'
import { createRoomCodec } from '../../webclient/src/rooms.ts'
import { checkSupabaseConnection, verifySupabaseAccessToken } from './supabase.ts'

export function createTokenApp(roomPrefix: string | string[]) {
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

  app.use('/token', cors({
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
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return c.json({ error: 'Expected a JSON object' }, 400)
    }

    const role = 'role' in body ? body.role : 'client'
    if (role !== 'client' && role !== 'agent') return c.json({ error: 'Invalid participant role' }, 400)
    if (role === 'agent') {
      const accessToken = c.req.header('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
      if (!accessToken || !await verifySupabaseAccessToken(c.env, accessToken)) {
        return c.json({ error: 'A valid staff session is required' }, 401)
      }
    }

    const requestedPrefix = 'room_prefix' in body ? body.room_prefix : defaultRoomPrefix
    const rooms = typeof requestedPrefix === 'string' ? codecs.get(requestedPrefix) : undefined
    if (!rooms) return c.json({ error: 'Invalid room prefix' }, 400)

    // A new call gets a fresh room; invitations join an existing room in this integration.
    const room = 'room_name' in body ? body.room_name : rooms.create()
    if (typeof room !== 'string' || !rooms.isRoom(room)) {
      return c.json({ error: 'Use the room_name returned when the session was created' }, 400)
    }
    const name = 'participant_name' in body ? body.participant_name : undefined
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 80)) {
      return c.json({ error: 'participant_name must contain 1 to 80 characters' }, 400)
    }

    const token = new AccessToken(c.env.LIVEKIT_API_KEY, c.env.LIVEKIT_API_SECRET, {
      identity: crypto.randomUUID(),
      name: name?.trim(),
      ttl: '10m',
    })
    token.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: false })
    return c.json({
      server_url: c.env.LIVEKIT_URL,
      participant_token: await token.toJwt(),
      room_name: room,
    }, 201)
  })

  return app
}
