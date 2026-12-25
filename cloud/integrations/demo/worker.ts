import { management } from './management.ts'
import { endDemoCall, reconcileDemoCalls } from '../../clients/backend/src/call-history.ts'
import { TokenVerifier } from 'livekit-server-sdk'
import { callNotFound } from './staff-not-found.ts'
import { callStatus, roomService } from '../../clients/backend/src/queue.ts'
import { deleteExpiredDocuments, documents } from './documents.ts'
import { boxApi } from './box.ts'
import { createIntegrationWorker } from '../worker.ts'
import { languageFromPath, stripLanguagePrefix } from '../../clients/webclient/src/language.ts'
import { createRoomCodec } from '../../clients/webclient/src/rooms.ts'
import { roomPrefix, urls } from './config.ts'

const integration = createIntegrationWorker(roomPrefix, { origin: urls.staff })
const rooms = createRoomCodec(roomPrefix)

// These public endpoints create rooms, database rows or stored files.
async function limited(request: Request, env: Env, url: URL) {
  const limiter = (env as Env & { PUBLIC_WRITES?: { limit(options: { key: string }): Promise<{ success: boolean }> } }).PUBLIC_WRITES
  const box = url.hostname === 'box.demo.helpbox.live' && url.pathname === '/calls'
  if (!limiter || request.method !== 'POST' || !(box || url.pathname === '/token' || url.pathname === '/documents')) return false
  const address = request.headers.get('CF-Connecting-IP') || 'unknown'
  return !(await limiter.limit({ key: (box ? '/token' : url.pathname) + ':' + address })).success
}

export default {
  async scheduled(event: ScheduledController, env: Env) {
    // Runs every two minutes. A failed cleanup must not stop calls from being closed.
    if (new Date(event.scheduledTime).getUTCMinutes() === 0) {
      await deleteExpiredDocuments(env).catch(reason => console.error(reason?.message))
    }
    await reconcileDemoCalls(env)
  },

  async fetch(...args: Parameters<typeof integration.fetch>) {
    const [request, env, ctx] = args
    const url = new URL(request.url)
    if (await limited(request, env, url)) {
      return Response.json({ error: 'Too many requests' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } })
    }
    if ((url.origin === urls.staff || url.origin === urls.client) && /^\/(manage|waiting-ads)(\/|$)/.test(url.pathname)) {
      return management(request, env, url).catch(reason => {
        const code = /^Management API (\d+)$/.exec(reason?.message)?.[1] || (reason instanceof SyntaxError ? 'invalid-json' : reason instanceof TypeError ? 'fetch' : 'unavailable')
        console.error('Demo management unavailable', code)
        return new Response(null, { status: 503, headers: { 'X-Upstream-Status': code } })
      })
    }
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
      const now = Date.now()
      await roomService(env).updateRoomMetadata(room, action + ':' + now)
      if (action === 'ended') {
        try {
          await endDemoCall(env, room, now)
        } catch {
          // Scheduled reconciliation will close this room if the write failed.
          return new Response(null, { status: 503 })
        }
      }
      return new Response(null, { status: 204 })
    }
    if (url.origin === urls.staff && ['GET', 'HEAD'].includes(request.method)
      && /^\/call(?:\/|$)/.test(url.pathname)) {
      const room = rooms.fromUrl(new URL(url.pathname, urls.staff))
      if (!room) return callNotFound(request, 'staff')
      try {
        if (!(await callStatus(env, room, true)).active) return callNotFound(request, 'staff')
      } catch {
        // The queue can retry if the call service is temporarily unavailable.
      }
      return Response.redirect(urls.staff + '/', 302)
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
      const asset = await integration.fetch(...args)
      if (url.pathname !== '/assets/dm-sans.ttf') return asset
      // Email apps load the font from another origin.
      const font = new Response(asset.body, asset)
      font.headers.set('Access-Control-Allow-Origin', '*')
      return font
    }

    const language = languageFromPath(url.pathname)
    const logical = stripLanguagePrefix(url.pathname)
    const home = new URL(language ? '/' + language : '/', urls.client)
    if (!language && !url.search) {
      const preferred = request.headers.get('Accept-Language') ?? ''
      const redirectLanguage = /^fr\b/i.test(preferred) ? 'fr'
        : /^es\b/i.test(preferred) ? 'es'
        : /^de\b/i.test(preferred) ? 'de'
        : /^pl\b/i.test(preferred) ? 'pl' : ''
      if (redirectLanguage && (['/', '/about', '/terms', '/help'].includes(logical) || /^\/call(?:\/|$)/.test(logical))) {
        const target = logical === '/' ? '/' + redirectLanguage : '/' + redirectLanguage + logical
        return Response.redirect(new URL(target, urls.client).href, 302)
      }
    }
    const call = logical.startsWith('/call/') && rooms.fromUrl(new URL(url.pathname, home))
    const isCallPath = /^\/call(?:\/|$)/.test(logical)
    const unavailableCall = async () => {
      // Render expired invitations in the same shell without attempting to join.
      const fallback = callNotFound(request, 'client')
      if (request.method === 'HEAD') return fallback
      const asset = await env.ASSETS.fetch(new Request(new URL('/client/', home)))
      const html = await asset.text()
      if (!asset.ok || !html.includes('<div id="root">')) return fallback
      return new Response(html.replace('<div id="root">', '<div id="root" data-missing-call>'), {
        status: 404, headers: fallback.headers,
      })
    }
    if (isCallPath && !call) return unavailableCall()
    if (!call && (!['/', '/about', '/terms', '/help'].includes(logical) || url.search)) return Response.redirect(home.href, 302)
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
