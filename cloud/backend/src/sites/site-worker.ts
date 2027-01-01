import { TokenVerifier } from 'livekit-server-sdk'
import { createTokenApp } from '../app.ts'
import { endCall, reconcileCalls } from '../call-history.ts'
import { callStatus, roomService } from '../queue.ts'
import { languageFromPath, pickLanguage, stripLanguagePrefix } from '../../../clients/shared/src/language.ts'
import { createRoomCodec } from '../../../clients/shared/src/rooms.ts'
import { boxApi } from './box.ts'
import { deleteExpiredDocuments, documents } from './documents.ts'
import { management } from './management.ts'
import { callNotFound } from './staff-not-found.ts'
import type { Site } from './site.ts'

const isCallPath = (path: string) => /^\/call(?:\/|$)/.test(path)

// Every site runs this same worker. Only its settings differ.
export function createSiteWorker(site: Site) {
  const { roomPrefix, urls } = site
  const rooms = createRoomCodec(roomPrefix)
  const api = createTokenApp(rooms, urls.staff)
  const clientHost = new URL(urls.client).host
  const staffHost = new URL(urls.staff).host
  // Sites with their own help center link to it instead of showing the sample one.
  const pages = ['/', '/terms', '/accessibility', ...(site.assistanceUrl.en === '/help' ? ['/help'] : [])]

  // Anyone can call these. They create rooms, database rows, stored files or emails, or check a password.
  async function limited(request: Request, env: Env, path: string) {
    if (!env.PUBLIC_WRITES || !['POST', 'PUT'].includes(request.method)) return false
    // Changing availability also uses PUT, for an agent who is already signed in.
    if (!['/token', '/documents', '/staff-password'].includes(path) && !(path === '/staff-session' && request.method === 'POST')) return false
    const address = request.headers.get('CF-Connecting-IP') || 'unknown'
    return !(await env.PUBLIC_WRITES.limit({ key: path + ':' + address })).success
  }

  // Documents and departures come from someone holding the token of a call.
  async function callRequest(request: Request, env: Env, url: URL) {
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!token) return new Response(null, { status: 401 })
    const claims = await new TokenVerifier(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET).verify(token).catch(() => null)
    const room = claims?.video?.room
    if (!claims?.video?.roomJoin || !rooms.isRoom(room)) return new Response(null, { status: 403 })
    if (url.pathname === '/documents') return documents(site, request, env, room, claims.attributes?.role, claims.sub)
    // Only a call participant can mark departure. Visiting an invitation
    // does not modify the room or reset the grace period.
    const ended = url.searchParams.get('ended') === '1'
    const now = Date.now()
    await roomService(env).updateRoomMetadata(room, (ended ? 'ended:' : 'departed:') + now)
    if (ended) {
      try {
        await endCall(env, room, now)
      } catch {
        // Scheduled reconciliation will close this room if the write failed.
        return new Response(null, { status: 503 })
      }
    }
    return new Response(null, { status: 204 })
  }

  async function staffPage(request: Request, env: Env, url: URL) {
    const home = () => Response.redirect(urls.staff + '/', 302)
    if (isCallPath(url.pathname)) {
      const room = rooms.fromUrl(new URL(url.pathname, urls.staff))
      if (!room) return callNotFound(site, request, 'staff')
      try {
        if (!(await callStatus(env, room, true)).active) return callNotFound(site, request, 'staff')
      } catch {
        // The queue can retry if the call service is temporarily unavailable.
      }
      return home()
    }
    const headers = new Headers(request.headers)
    headers.delete('Cookie')
    headers.delete('Authorization')
    const asset = await env.ASSETS.fetch(new Request(new URL('/staff' + url.pathname, url), { method: request.method, headers }))
    const navigation = request.headers.get('Sec-Fetch-Mode') === 'navigate' || request.headers.get('Accept')?.includes('text/html')
    if (asset.status === 404 && url.pathname !== '/' && (navigation || !/\.[^/]+$/.test(url.pathname))) return home()
    if (!asset.headers.get('Content-Type')?.includes('text/html')) return asset
    const response = new Response(asset.body, asset)
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('Content-Security-Policy', "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; worker-src 'self' blob:")
    response.headers.set('Referrer-Policy', 'no-referrer')
    response.headers.set('X-Content-Type-Options', 'nosniff')
    response.headers.set('X-Frame-Options', 'DENY')
    return response
  }

  async function clientPage(request: Request, env: Env, url: URL) {
    // Keep resources available to the app without exposing them as page routes.
    if (request.headers.get('Sec-Fetch-Mode') !== 'navigate' && /^\/(assets|icons)\//.test(url.pathname)) {
      const asset = await env.ASSETS.fetch(new Request(new URL('/client' + url.pathname, url), request))
      if (url.pathname !== '/assets/dm-sans.ttf') return asset
      // Email apps load the font from another origin.
      const font = new Response(asset.body, asset)
      font.headers.set('Access-Control-Allow-Origin', '*')
      return font
    }

    const language = languageFromPath(url.pathname)
    const path = stripLanguagePrefix(url.pathname)
    const home = new URL(language ? '/' + language : '/', urls.client)
    if (!language && !url.search && (pages.includes(path) || isCallPath(path))) {
      const preferred = pickLanguage((request.headers.get('Accept-Language') ?? '').split(','))
      if (preferred !== 'en') return Response.redirect(urls.client + '/' + preferred + (path === '/' ? '' : path), 302)
    }
    if (!isCallPath(path)) {
      if (!pages.includes(path) || url.search) return Response.redirect(home.href, 302)
      // Fetch the directory directly. Cloudflare redirects /client/index.html
      // to /client/, which would discard the invitation URL in the browser.
      return env.ASSETS.fetch(new Request(new URL('/client/', home), request))
    }

    const room = rooms.fromUrl(new URL(url.pathname, home))
    let open = Boolean(room)
    if (room) {
      try {
        const status = await callStatus(env, room, true)
        open = status.active || status.remaining > 0
      } catch {
        // On a temporary outage the join screen can retry through /token.
      }
    }
    if (open) {
      const page = await env.ASSETS.fetch(new Request(new URL('/client/', home), request))
      const response = new Response(page.body, page)
      response.headers.set('Cache-Control', 'private, no-store')
      return response
    }
    // Render expired invitations in the same shell without attempting to join.
    const fallback = callNotFound(site, request, 'client')
    if (request.method === 'HEAD') return fallback
    const page = await env.ASSETS.fetch(new Request(new URL('/client/', home)))
    const html = await page.text()
    if (!page.ok || !html.includes('<div id="root">')) return fallback
    return new Response(html.replace('<div id="root">', '<div id="root" data-missing-call>'), {
      status: 404, headers: fallback.headers,
    })
  }

  return {
    async scheduled(event: ScheduledController, env: Env) {
      // Runs every two minutes. A failed cleanup must not stop calls from being closed.
      if (new Date(event.scheduledTime).getUTCMinutes() === 0) {
        await deleteExpiredDocuments(env).catch(reason => console.error(reason?.message))
      }
      await reconcileCalls(env, roomPrefix)
    },

    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const url = new URL(request.url)
      const path = url.pathname
      const reading = request.method === 'GET' || request.method === 'HEAD'
      const box = url.host === site.boxHost
      if (await limited(request, env, box && path === '/calls' ? '/token' : path)) {
        return Response.json({ error: 'Too many requests' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } })
      }
      if (box) {
        if (reading) return Response.redirect(urls.client + '/', 302)
        return boxApi(roomPrefix, request, async () => api.fetch(new Request(urls.client + '/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'client', participant_name: 'HelpBox' }),
        }), env, ctx))
      }

      const staff = url.host === staffHost
      if (!staff && url.host !== clientHost) return new Response('Not found', { status: 404 })
      if (/^\/(manage|waiting-ads)(\/|$)/.test(path)) {
        return management(site, request, env, url).catch(reason => {
          const code = /^Management API (\d+)$/.exec(reason?.message)?.[1] || (reason instanceof SyntaxError ? 'invalid-json' : reason instanceof TypeError ? 'fetch' : 'unavailable')
          console.error('Management unavailable', code)
          return new Response(null, { status: 503, headers: { 'X-Upstream-Status': code } })
        })
      }
      if (path === '/documents' || (path === '/call-departure' && request.method === 'POST')) return callRequest(request, env, url)
      if (staff ? ['/token', '/calls', '/staff-session', '/staff-password', '/health/supabase'].includes(path)
        : (path === '/token' && !reading) || (path === '/health/supabase' && request.headers.get('Sec-Fetch-Mode') !== 'navigate')) {
        return api.fetch(request, env, ctx)
      }
      if (!reading) return new Response('Not found', { status: 404 })
      return staff ? staffPage(request, env, url) : clientPage(request, env, url)
    },
  }
}
