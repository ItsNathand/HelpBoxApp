export interface Session {
  server_url: string
  participant_token: string
  elapsedMs?: number
  room_name: string
}

export type CallResult = 'ended' | 'failed'

export function parseSession(value: unknown, isRoom: (room: unknown) => boolean): Session {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid call session')
  const session = value as Record<string, unknown>
  if (typeof session.server_url !== 'string'
    || typeof session.participant_token !== 'string' || !session.participant_token.trim()
    || typeof session.room_name !== 'string' || !isRoom(session.room_name)) {
    throw new Error('Invalid call session')
  }
  const server = new URL(session.server_url)
  if (!['ws:', 'wss:'].includes(server.protocol)) throw new Error('Invalid call server')
  return {
    server_url: session.server_url,
    participant_token: session.participant_token,
    room_name: session.room_name,
    ...(typeof session.elapsedMs === 'number' && session.elapsedMs >= 0 ? { elapsedMs: session.elapsedMs } : {}),
  }
}
