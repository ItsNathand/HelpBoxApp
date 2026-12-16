import { useRef } from 'react'
import type { ComponentType } from 'react'
import { LiveKitRoom, RoomAudioRenderer } from '@livekit/components-react'
import type { Session, CallResult } from '../../protocol/session.ts'
import type { CallRole } from '../../protocol/rooms.ts'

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
    <RoomAudioRenderer />
  </LiveKitRoom>
}
