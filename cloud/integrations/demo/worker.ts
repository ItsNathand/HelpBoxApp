import { TokenVerifier } from 'livekit-server-sdk'
import { callNotFound } from './staff-not-found.ts'
import { callStatus, roomService } from '../../clients/backend/src/queue.ts'
import { documents } from './documents.ts'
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
    if ((url.pathname === '/documents' || (url.pathname === '/call-departure' && request.method === 'POST'))
      && (url.origin === urls.client || url.origin === urls.staff)) {
      const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
      if (!token) return new Response(null, { status: 401 })
      const claims = await new TokenVerifier(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET)
        .verify(token).catch(() => null)
      const room = claims?.video?.room
      if (!claims?.video?.roomJoin || !rooms.isRoom(room)) return new Response(null, { status: 403 })
      if (url.pathname === '/documents') {
        return documents(request, env, room, claims.attributes?.role, claims.sub)
      }
      // Only a call participant can mark departure. Visiting an invitation
      // does not modify the room or reset the grace period.
      const action = url.searchParams.get('ended') === '1' ? 'ended' : 'departed'
      await roomService(env).updateRoomMetadata(room, action + ':' + Date.now())
      return new Response(null, { status: 204 })
    }
    if (url.origin === urls.staff && ['GET', 'HEAD'].includes(request.method)
      && /^\/call(?:\/|$)/.test(url.pathname)) {
      const room = rooms.fromUrl(new URL(url.pathname, urls.staff))
      if (!room) return callNotFound(request, 'staff')
      try {
        if (!(await callStatus(env, room, true)).active) return callNotFound(request, 'staff')
      } catch {
        // Let the staff app retry if the call service is temporarily unavailable.
      }
    }
    if (url.hostname === 'box.demo.helpbox.live') {
      if (request.method === 'GET' || request.method === 'HEAD') {
        return Response.redirect(new URL('/', urls.client).href, 302)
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
    if (!navigation && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/health/supabase')) {
      return integration.fetch(...args)
    }

    const home = new URL('/', urls.client)
    const call = url.pathname.startsWith('/call/') && rooms.fromUrl(new URL(url.pathname, home))
    const isCallPath = /^\/call(?:\/|$)/.test(url.pathname)
    const unavailableCall = () => callNotFound(request, 'client')
    if (isCallPath && !call) return unavailableCall()
    if (!call && (url.pathname !== '/' || url.search)) return Response.redirect(home.href, 302)
    if (call) {
      try {
        const status = await callStatus(env, call, true)
        if (!status.active && !status.remaining) {
          return unavailableCall()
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
