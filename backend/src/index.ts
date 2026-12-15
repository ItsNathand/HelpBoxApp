import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { timingSafeEqual } from 'hono/utils/buffer'
import { AccessToken } from 'livekit-server-sdk'

const app = new Hono<{ Bindings: Env }>()
const testRoom = /^helpbox-test-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

app.get('/', (c) => c.json({ status: 'Backend online' }))

app.use('/token', cors({
  allowMethods: ['POST'],
  allowHeaders: ['Content-Type', 'X-Test-Password'],
}))

app.post('/token', async (c, next) => {
  c.header('Cache-Control', 'no-store')
  const { TEST_PASSWORD, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = c.env
  if (!TEST_PASSWORD || !LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return c.json({ error: 'Token service is not configured' }, 503)
  }
  const password = c.req.header('X-Test-Password')
  if (!password || !await timingSafeEqual(password, TEST_PASSWORD)) {
    return c.json({ error: 'Invalid test credentials' }, 401)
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

  // The first participant gets a fresh test room. A second device can join it by name.
  const room = 'room_name' in body ? body.room_name : `helpbox-test-${crypto.randomUUID()}`
  if (typeof room !== 'string' || !testRoom.test(room)) {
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

export default app
