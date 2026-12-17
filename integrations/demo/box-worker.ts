import { boxApi } from './box.ts'
import { urls } from './config.ts'

export default {
  async fetch(request: Request) {
    if (request.method === 'GET' || request.method === 'HEAD') {
      return Response.redirect(new URL('/', urls.client), 302)
    }

    return boxApi(request, () => fetch(new Request(new URL('/token', urls.client), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'client', participant_name: 'HelpBox' }),
    })))
  },
}
