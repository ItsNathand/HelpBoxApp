import { createTokenApp } from '../clients/backend/src/app.ts'
import { createRoomCodec } from '../clients/webclient/src/rooms.ts'

interface WorkerBindings extends Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  AGENT_URL: string
}

async function serveApplication(
  request: Request,
  env: WorkerBindings,
  url: URL,
  isStaff: boolean,
  rooms: ReturnType<typeof createRoomCodec>,
) {
  const role = isStaff ? 'staff' : 'client'
  const assetUrl = new URL(url)
  assetUrl.pathname = `/${role}${url.pathname}`
  const asset = await env.ASSETS.fetch(new Request(assetUrl, request))
  const room = rooms.fromUrl(url)
  const validCallRoute = room && url.pathname.replace(/\/$/, '') === rooms.path(room)
  const staffHomeOrCall = url.pathname === '/' || validCallRoute
  const isNavigation = request.headers.get('Sec-Fetch-Mode') === 'navigate'
    || request.headers.get('Accept')?.includes('text/html')
  if (isStaff && isNavigation && !staffHomeOrCall && asset.status === 404) {
    return Response.redirect(new URL('/', env.AGENT_URL).href, 302)
  }
  if (asset.status !== 404 || /\.[^/]+$/.test(url.pathname)) return asset

  if (isStaff && !staffHomeOrCall) {
    return Response.redirect(new URL('/', env.AGENT_URL).href, 302)
  }

  assetUrl.pathname = `/${role}/index.html`
  return env.ASSETS.fetch(new Request(assetUrl, request))
}

export function createIntegrationWorker(roomPrefix: string, existingStaff?: string[]) {
  const api = createTokenApp(roomPrefix, existingStaff)
  const rooms = createRoomCodec(roomPrefix)

  return {
    async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext) {
      const url = new URL(request.url)
      const isStaff = url.hostname === new URL(env.AGENT_URL).hostname
      if (existingStaff && (url.pathname === '/calls' || url.pathname === '/staff-session')) {
        if (!isStaff) return new Response(null, { status: 404 })
        return api.fetch(request, env, ctx)
      }
      if (url.pathname === '/token' || url.pathname === '/health/supabase') {
        return api.fetch(request, env, ctx)
      }

      if (/^\/agent(?:\/|$)/.test(url.pathname)) {
        const target = new URL(url.pathname.replace(/^\/agent/, '') || '/', env.AGENT_URL)
        target.search = url.search
        return Response.redirect(target.href, 307)
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Not found', { status: 404 })
      }

      if (!isStaff && (url.pathname === '/client' || url.pathname.startsWith('/client/'))) {
        const target = new URL(url)
        target.pathname = url.pathname.slice('/client'.length) || '/'
        return Response.redirect(target.href, 307)
      }

      return serveApplication(request, env, url, isStaff, rooms)
    },
  }
}
