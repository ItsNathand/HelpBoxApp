import { RoomServiceClient } from 'livekit-server-sdk'

export function roomService(env: Env) {
  return new RoomServiceClient(env.LIVEKIT_URL.replace(/^ws/, 'http'),
    env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, { requestTimeout: 5 })
}

// LiveKit can retain empty rooms after the last participant leaves.
export async function activeCall(env: Env, room: string) {
  const rooms = await roomService(env).listRooms([room])
  return rooms.some(candidate => candidate.name === room && candidate.numParticipants > 0)
}

export async function waitingClient(service: RoomServiceClient, room: string) {
  const people = await service.listParticipants(room)
  if (people.length !== 1 || people[0].attributes.role !== 'client') return null
  return { room, joinedAt: Number(people[0].joinedAt) * 1000 }
}

export async function waitingCalls(env: Env, isRoom: (name: string) => boolean) {
  const service = roomService(env)
  const rooms = (await service.listRooms()).filter(room => isRoom(room.name) && room.numParticipants === 1)
  const calls = []
  for (let i = 0; i < rooms.length; i += 5) {
    const batch = await Promise.all(rooms.slice(i, i + 5).map(room => waitingClient(service, room.name)))
    for (const call of batch) if (call) calls.push(call)
  }
  return calls.sort((a, b) => a.joinedAt - b.joinedAt || a.room.localeCompare(b.room))
}
