import { createTokenApp } from '../backend/src/app.ts'

interface WorkerBindings {
  ASSETS: { fetch(request: Request): Promise<Response> }
  AGENT_URL: string
}

export function createIntegrationWorker(roomPrefix: string) {
  const api = createTokenApp(roomPrefix)

  return {
    async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext) {
      const url = new URL(request.url)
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
