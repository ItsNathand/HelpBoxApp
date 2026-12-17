export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/token' || url.pathname === '/health/supabase') {
      return env.BACKEND.fetch(request)
    }
    if (env.AGENT_URL && /^\/agent(?:\/|$)/.test(url.pathname)) {
      const target = new URL(url.pathname.replace(/^\/agent/, '') || '/', env.AGENT_URL)
      target.search = url.search
      return Response.redirect(target.href, 307)
    }
    return new Response('Not found', { status: 404 })
  },
}
