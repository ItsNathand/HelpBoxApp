import { reconnectWindowSeconds } from '../../clients/webclient/src/rooms.ts'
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

function roomMarker(metadata?: string) {
  return /^(departed|ended):(\d+)$/.exec(metadata || '')
}

// A reserved room is waiting before the caller joins, including while the
// browser permission prompt is still open. A departure hides it again.
export function roomStillWaiting(room: { numParticipants: number; metadata?: string; creationTimeMs: bigint; creationTime: bigint }) {
  const marker = roomMarker(room.metadata)
  if (marker) return false
  if (room.numParticipants > 1) return false
  if (room.numParticipants === 1) return true
  return Date.now() < createdAt(room) + graceMs
}

export async function waitingClient(service: RoomServiceClient, room: string, started?: number) {
  const people = await service.listParticipants(room)
  if (people.length === 0) return { room, joinedAt: started || Date.now() }
  if (people.length !== 1 || people[0].attributes.role !== 'client') return null
  return { room, joinedAt: started || Number(people[0].joinedAt) * 1000 }
}

// The refreshed page can ask to return before LiveKit notices the old one left.
export async function agentLeft(service: RoomServiceClient, room: string) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 500))
    const people = await service.listParticipants(room)
    if (!people.some(person => person.attributes.role === 'agent')) return true
  }
  return false
}

// LiveKit's full room list can lag several seconds behind create and delete.
// Open calls are already stored, and a lookup by those names is current.
async function openCallRooms(env: Env, roomPrefix: string) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null
  const url = new URL('/rest/v1/Call', env.SUPABASE_URL)
  url.searchParams.set('select', 'room_name')
  url.searchParams.set('ended_at', 'is.null')
  url.searchParams.set('room_name', 'like.' + roomPrefix + '*')
  url.searchParams.set('started_at', 'gte.' + new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
  const key = env.SUPABASE_SECRET_KEY
  const headers = new Headers({ apikey: key })
  if (key.startsWith('eyJ')) headers.set('Authorization', 'Bearer ' + key)
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000), cache: 'no-store' })
  if (!response.ok) throw new Error('Open calls unavailable')
  const rows = await response.json() as { room_name?: string }[]
  return rows.map(row => row.room_name).filter((name): name is string => Boolean(name))
}

export async function waitingCalls(env: Env, isRoom: (name: string) => boolean, roomPrefix: string) {
  const service = roomService(env)
  const names = await openCallRooms(env, roomPrefix)
  const listed = names ? (names.length ? await service.listRooms(names) : []) : await service.listRooms()
  const rooms = listed.filter(room => isRoom(room.name) && roomStillWaiting(room))
  const calls = []
  for (let i = 0; i < rooms.length; i += 5) {
    const batch = await Promise.all(rooms.slice(i, i + 5).map(room => room.numParticipants === 0
      ? { room: room.name, joinedAt: createdAt(room) }
      : waitingClient(service, room.name, createdAt(room))))
    for (const call of batch) if (call) calls.push(call)
  }
  return calls.sort((a, b) => a.joinedAt - b.joinedAt || a.room.localeCompare(b.room))
}
