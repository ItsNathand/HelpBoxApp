import { RoomEvent } from 'livekit-client'
import { config } from '../config.ts'
import { useCallback, useEffect, useRef } from 'react'
import type { ComponentType } from 'react'
import { LiveKitRoom, RoomAudioRenderer, useRoomContext } from '@livekit/components-react'
import type { Session, CallResult } from '../session.ts'
import { reconnectWindowSeconds, type CallRole } from '../rooms.ts'

export interface CallProps {
  session: Session
  role: CallRole
  onFinish: (result: CallResult, peerLeft?: boolean) => void
}

export interface CallScreenProps {
  participantToken: string
  elapsedMs?: number
  room: string
  role: CallRole
  leave: () => void
}

function DemoRoomEvents({ leave }: { leave: () => void }) {
  const room = useRoomContext()
  useEffect(() => {
    function resumeAudio() {
      if (!room.canPlaybackAudio) void room.startAudio().catch(() => {
        // The browser may require another interaction after a remote track arrives.
      })
    }
    let timeout: number | undefined
    function clearDeadline() {
      window.clearTimeout(timeout)
    }
    function waitForRejoin() {
      clearDeadline()
      timeout = window.setTimeout(leave, reconnectWindowSeconds * 1000)
    }
    function onMetadata(metadata: string) {
      if (metadata?.startsWith('ended:')) leave()
    }
    room.on(RoomEvent.RoomMetadataChanged, onMetadata)
    room.on(RoomEvent.ParticipantConnected, clearDeadline)
    room.on(RoomEvent.ParticipantDisconnected, waitForRejoin)
    document.addEventListener('click', resumeAudio, true)
    document.addEventListener('keydown', resumeAudio, true)
    return () => {
      clearDeadline()
      room.off(RoomEvent.RoomMetadataChanged, onMetadata)
      room.off(RoomEvent.ParticipantConnected, clearDeadline)
      room.off(RoomEvent.ParticipantDisconnected, waitForRejoin)
      document.removeEventListener('click', resumeAudio, true)
      document.removeEventListener('keydown', resumeAudio, true)
    }
  }, [room, leave])
  return null
}

export default function CallRoom({ session, role, onFinish, Screen }: CallProps & { Screen: ComponentType<CallScreenProps> }) {
  const finished = useRef(false)
  const finish = useCallback((result: CallResult, peerLeft = false) => {
    if (finished.current) return
    finished.current = true
    onFinish(result, peerLeft)
  }, [onFinish])
  const peerLeft = useCallback(() => finish('ended', true), [finish])
  return <LiveKitRoom serverUrl={session.server_url} token={session.participant_token}
    onError={() => finish('failed')} onDisconnected={() => finish('failed')}>
    <Screen participantToken={session.participant_token} elapsedMs={session.elapsedMs} room={session.room_name} role={role} leave={() => finish('ended')} />
    {(config.demoClient || config.demoStaff) && <DemoRoomEvents leave={peerLeft} />}
    <RoomAudioRenderer />
  </LiveKitRoom>
}
