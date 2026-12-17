import { createTokenApp } from '../clients/backend/src/app.ts'

interface WorkerBindings extends Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  AGENT_URL: string
}

export function createIntegrationWorker(roomPrefix: string, existingStaff?: string[]) {
  const api = createTokenApp(roomPrefix, existingStaff)

  return {
    async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext) {
      const url = new URL(request.url)
      if (existingStaff && (url.pathname === '/calls' || url.pathname === '/staff-session')) {
        if (url.hostname !== new URL(env.AGENT_URL).hostname) return new Response(null, { status: 404 })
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

      const role = url.hostname === new URL(env.AGENT_URL).hostname ? 'staff' : 'client'
      const assetUrl = new URL(url)
      assetUrl.pathname = `/${role}${url.pathname}`
      const asset = await env.ASSETS.fetch(new Request(assetUrl, request))
      if (asset.status !== 404 || /\.[^/]+$/.test(url.pathname)) return asset

      assetUrl.pathname = `/${role}/index.html`
      return env.ASSETS.fetch(new Request(assetUrl, request))
    },
  }
}
