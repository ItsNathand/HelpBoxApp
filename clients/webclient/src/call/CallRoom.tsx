import { RoomEvent } from 'livekit-client'
import { config } from '../config.ts'
import { useEffect, useRef } from 'react'
import type { ComponentType } from 'react'
import { LiveKitRoom, RoomAudioRenderer, useRoomContext } from '@livekit/components-react'
import type { Session, CallResult } from '../session.ts'
import type { CallRole } from '../rooms.ts'

export interface CallProps {
  session: Session
  role: CallRole
  onFinish: (result: CallResult) => void
}

export interface CallScreenProps {
  room: string
  role: CallRole
  leave: () => void
}

function EndWithPeer({ leave }: { leave: () => void }) {
  const room = useRoomContext()
  useEffect(() => {
    room.on(RoomEvent.ParticipantDisconnected, leave)
    return () => { room.off(RoomEvent.ParticipantDisconnected, leave) }
  }, [room, leave])
  return null
}

export default function CallRoom({ session, role, onFinish, Screen }: CallProps & { Screen: ComponentType<CallScreenProps> }) {
  const finished = useRef(false)
  function finish(result: CallResult) {
    if (finished.current) return
    finished.current = true
    onFinish(result)
  }
  return <LiveKitRoom serverUrl={session.server_url} token={session.participant_token}
    onError={() => finish('failed')} onDisconnected={() => finish('failed')}>
    <Screen room={session.room_name} role={role} leave={() => finish('ended')} />
    {(config.demoClient || config.demoStaff) && <EndWithPeer leave={() => finish('ended')} />}
    <RoomAudioRenderer />
  </LiveKitRoom>
}
