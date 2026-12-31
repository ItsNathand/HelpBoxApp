import { config } from './config.ts'
import { withLanguagePrefix } from './language.ts'
import { createRoomCodec } from './rooms.ts'
import type { CallRole } from './rooms.ts'

export const rooms = createRoomCodec(config.roomPrefix)

export function callUrl(room: string, role: CallRole = 'client'): URL {
  const origin = role === 'agent' ? import.meta.env.VITE_AGENT_URL : import.meta.env.VITE_CLIENT_URL
  const path = rooms.path(room)
  return new URL(role === 'client' && config.demoClient ? withLanguagePrefix(path) : path, origin)
}
