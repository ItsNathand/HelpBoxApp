import { config } from './config.ts'
import { createRoomCodec } from '../protocol/rooms.ts'
import type { CallRole } from '../protocol/rooms.ts'

export const rooms = createRoomCodec(config.roomPrefix)

export function callUrl(room: string, role: CallRole = 'client'): URL {
  const origin = role === 'agent' ? import.meta.env.VITE_AGENT_URL : import.meta.env.VITE_CLIENT_URL
  return new URL(rooms.path(room), origin)
}
