import { roomService } from './queue.ts'
import { supabase } from './supabase.ts'

async function write(env: Env, operation: string, values: Record<string, unknown>) {
  // All writes are idempotent, including retries after a lost response.
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await supabase(env, '/rest/v1/rpc/' + operation, { method: 'POST', json: values, timeout: 4000 }).catch(() => null)
    if (response?.ok) return
    if (response && response.status < 500 && response.status !== 429) {
      throw new Error('Supabase ' + operation + ' failed with HTTP ' + response.status)
    }
  }
  throw new Error('Supabase call history unavailable: ' + operation)
}

export function saveCall(env: Env, room: string, started: number, userId?: string) {
  return write(env, 'save_demo_call', {
    p_room: room, p_started_at: new Date(started).toISOString(), p_user: userId ?? null,
  })
}

// Only the agent who answered an open call may return to it after a refresh.
export async function answeredBy(env: Env, room: string, userId: string) {
  const query = new URLSearchParams({
    select: 'room_name', room_name: 'eq.' + room, agent_id: 'eq.' + userId, ended_at: 'is.null',
  })
  const response = await supabase(env, '/rest/v1/Call?' + query, { timeout: 4000 })
  if (!response.ok) throw new Error('Call assignment unavailable')
  return (await response.json<unknown[]>()).length > 0
}

export function endCall(env: Env, room: string, ended: number) {
  return write(env, 'end_demo_calls', { p_rooms: [room], p_ended_at: new Date(ended).toISOString() })
}

// A closed browser or a disconnected kiosk may never send an explicit end.
// LiveKit retains empty rooms through the reconnect window. Never treat a
// failed listing as an empty list, or close a room created during the scan.
export async function reconcileCalls(env: Env, roomPrefix: string) {
  const checkedAt = new Date().toISOString()
  const rooms = await roomService(env).listRooms()
  const active = rooms.filter(r => r.name.startsWith(roomPrefix) && !r.metadata?.startsWith('ended:'))
  await write(env, 'reconcile_demo_calls', { p_active: active.map(r => r.name), p_checked_at: checkedAt, p_prefix: roomPrefix })
}
