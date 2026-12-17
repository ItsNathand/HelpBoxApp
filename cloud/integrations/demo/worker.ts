import { activeCall } from '../../clients/backend/src/queue.ts'
import { boxApi } from './box.ts'
import { createIntegrationWorker } from '../worker.ts'
import { createRoomCodec } from '../../clients/webclient/src/rooms.ts'
import { roomPrefix, urls } from './config.ts'

// SHA-256 of the two Supabase IDs that predate staff roles.
// New agents need app_metadata.staff = true. Explicit false revokes access.
const existingStaff = [
  '27e1f154bce7d8ecaf121b5452aaa6577aa93fb02c521624e42a7edcb378af34',
  'd648f33b26a20d70efe7bb744b93db5b1d768b77093b5847adb0acfe14b35c0b',
]

const integration = createIntegrationWorker(roomPrefix, existingStaff)
const rooms = createRoomCodec(roomPrefix)

export default {
  async fetch(...args: Parameters<typeof integration.fetch>) {
    const [request, env, ctx] = args
    const url = new URL(request.url)
    if (url.hostname === 'box.demo.helpbox.live') {
      if (request.method === 'GET' || request.method === 'HEAD') {
        return Response.redirect(new URL('/', urls.client), 302)
      }
      return boxApi(request, () => integration.fetch(new Request(new URL('/token', urls.client), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'client', participant_name: 'HelpBox' }),
      }), env, ctx))
    }
    if (url.origin !== urls.client || !['GET', 'HEAD'].includes(request.method)) {
      return integration.fetch(...args)
    }

    // Keep resources available to the app without exposing them as page routes.
    const navigation = request.headers.get('Sec-Fetch-Mode') === 'navigate'
    if (!navigation && (url.pathname.startsWith('/assets/') || url.pathname === '/health/supabase')) {
      return integration.fetch(...args)
    }

    const home = new URL('/', urls.client)
    const call = url.pathname.startsWith('/call/') && rooms.fromUrl(new URL(url.pathname, home))
    if (!call && (url.pathname !== '/' || url.search)) return Response.redirect(home.href, 302)
    if (call) {
      try {
        if (!await activeCall(env, call)) {
          return new Response(null, { status: 302, headers: { Location: home.href, 'Cache-Control': 'no-store' } })
        }
      } catch {
        // On a temporary outage the join screen can retry through /token.
      }
    }
    // Fetch the directory directly. Cloudflare redirects /client/index.html
    // to /client/, which would discard the invitation URL in the browser.
    const page = await env.ASSETS.fetch(new Request(new URL('/client/', home), request))
    if (!call) return page
    const response = new Response(page.body, page)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  },
}
