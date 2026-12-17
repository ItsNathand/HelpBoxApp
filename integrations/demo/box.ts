import { roomPrefix } from './config.ts'

// The box creates passenger calls only. Never forward caller-selected roles,
// room IDs, credentials or headers to the shared backend.
export async function boxApi(request: Request, create: () => Promise<Response>) {
  const headers = { 'Cache-Control': 'no-store' }
  if (new URL(request.url).pathname !== '/calls') {
    return Response.json({ error: 'not_found' }, { status: 404, headers })
  }
  if (request.method !== 'POST') {
    return Response.json({ error: 'method_not_allowed' }, { status: 405, headers: { ...headers, Allow: 'POST' } })
  }
  const response = await create()
  if (!response.ok) return Response.json({ error: 'unavailable' }, { status: 503, headers })
  const { room_name, server_url, participant_token } = await response.json() as {
    room_name: string; server_url: string; participant_token: string
  }
  return Response.json({
    id: room_name.slice(roomPrefix.length), url: server_url, token: participant_token,
  }, { status: 201, headers })
}
