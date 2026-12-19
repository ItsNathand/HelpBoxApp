import { reconnectWindowSeconds } from '../../webclient/src/rooms.ts'
import { RoomServiceClient } from 'livekit-server-sdk'

export function roomService(env: Env) {
  return new RoomServiceClient(env.LIVEKIT_URL.replace(/^ws/, 'http'),
    env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { requestTimeout: 5 })
}

// Keep empty rooms for the reconnect window and the subsequent completion screen.
const graceMs = reconnectWindowSeconds * 1000
export const demoRoomOptions = {
  maxParticipants: 2, emptyTimeout: reconnectWindowSeconds * 2, departureTimeout: reconnectWindowSeconds * 2,
}

function createdAt(room: { creationTimeMs: bigint; creationTime: bigint }) {
  return Number(room.creationTimeMs) || Number(room.creationTime) * 1000
}

export async function callStatus(env: Env, room: string, retryDeparture = false): Promise<{
  active: boolean; started: number; remaining: number
}> {
  const rooms = await roomService(env).listRooms([room])
  const candidate = rooms.find(item => item.name === room)
  if (!candidate) return { active: false, started: 0, remaining: 0 }
  const started = createdAt(candidate)
  const marker = /^(departed|ended):(\d+)$/.exec(candidate.metadata || '')
  const ended = marker?.[1] === 'ended'
  const expires = (marker ? Number(marker[2]) : started) + (ended ? 0 : graceMs)
  const now = Date.now()
  if (!ended && (candidate.numParticipants > 0 || now < expires)) {
    return { active: true, started, remaining: 0 }
  }
  // Navigation can beat the pagehide request that starts the reconnect window.
  if (!ended && retryDeparture) {
    await new Promise(resolve => setTimeout(resolve, 500))
    return callStatus(env, room)
  }
  return { active: false, started, remaining: Math.max(0, expires + graceMs - now) }
}

export async function waitingClient(service: RoomServiceClient, room: string, started?: number) {
  const people = await service.listParticipants(room)
  if (people.length !== 1 || people[0].attributes.role !== 'client') return null
  return { room, joinedAt: started || Number(people[0].joinedAt) * 1000 }
}

export async function waitingCalls(env: Env, isRoom: (name: string) => boolean) {
  const service = roomService(env)
  const rooms = (await service.listRooms()).filter(room => isRoom(room.name) && room.numParticipants === 1 && !room.metadata?.startsWith('ended:'))
  const calls = []
  for (let i = 0; i < rooms.length; i += 5) {
    const batch = await Promise.all(rooms.slice(i, i + 5).map(room => waitingClient(service, room.name, createdAt(room))))
    for (const call of batch) if (call) calls.push(call)
  }
  return calls.sort((a, b) => a.joinedAt - b.joinedAt || a.room.localeCompare(b.room))
}
