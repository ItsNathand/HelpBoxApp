import { config } from '../../frontend/config'
export type CallRole = 'client' | 'agent'
const roomPrefix = config.roomPrefix
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
const roomId = new RegExp('^' + uuid + '$', 'i')
const callPath = new RegExp('^/(?:agent/)?call/(' + uuid + ')/?$', 'i')

export function roomFromUrl(url: URL): string {
  const match = url.pathname.match(callPath)
  return match ? roomPrefix + match[1].toLowerCase() : url.searchParams.get('room') || ''
}

export function roomFromInput(value: string): string {
  const input = value.trim()
  const id = input.toLowerCase().startsWith(roomPrefix.toLowerCase()) ? input.slice(roomPrefix.length) : input
  if (roomId.test(id)) return roomPrefix + id.toLowerCase()
  try { return roomFromUrl(new URL(input, location.origin)) }
  catch { return '' }
}

export function appUrl(role: CallRole): URL {
  const origin = role === 'agent' ? import.meta.env.VITE_AGENT_URL : import.meta.env.VITE_CLIENT_URL
  return new URL('/', origin)
}

export function callUrl(room: string, role: CallRole = 'client'): URL {
  return new URL('/call/' + room.replace(roomPrefix, ''), appUrl(role))
}
