export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/token') return new Response('Not found', { status: 404 })
    return env.BACKEND.fetch(request)
  },
}
