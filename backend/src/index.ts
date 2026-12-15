import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { AcessToken } from 'livekit-server-sdk'

type Bindings = {
	LIVEKIT_URL: string
	LIVEKIT_API_KEY: string
	LIVEKIT_API_SECRET: string
	TEST_PASSWORD: string
}
const app = new Hono<{Bindings: Bindings}>()
app.use('/token',cors())
app.get('/', (c) => {
  return c.json({status: 'Backend onliiiine'})
})

export default app
