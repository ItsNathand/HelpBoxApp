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
  autoStartMedia?: boolean
  onAgentConnected?: () => void
  onTokenRefresh?: (token: string) => void
  onRequestEnd?: () => void
  onFinish: (result: CallResult, peerLeft?: boolean) => void
}

export interface CallScreenProps {
  participantToken: string
  elapsedMs?: number
  room: string
  role: CallRole
  autoStartMedia?: boolean
  onAgentConnected?: () => void
  leave: () => void
}

function DemoRoomEvents({ leave, onTokenRefresh }: Pick<CallProps, 'onTokenRefresh'> & { leave: () => void }) {
  const room = useRoomContext()
  useEffect(() => {
    const engine = room.engine
    if (onTokenRefresh) engine.on('tokenRefreshed', onTokenRefresh)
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
    function onConnected() {
      if (room.metadata?.startsWith('ended:')) leave()
      else if (config.demoStaff && room.remoteParticipants.size === 0) waitForRejoin()
    }
    room.on(RoomEvent.Connected, onConnected)
    room.on(RoomEvent.RoomMetadataChanged, onMetadata)
    room.on(RoomEvent.ParticipantConnected, clearDeadline)
    room.on(RoomEvent.ParticipantDisconnected, waitForRejoin)
    document.addEventListener('click', resumeAudio, true)
    document.addEventListener('keydown', resumeAudio, true)
    return () => {
      clearDeadline()
      if (onTokenRefresh) engine.off('tokenRefreshed', onTokenRefresh)
      room.off(RoomEvent.Connected, onConnected)
      room.off(RoomEvent.RoomMetadataChanged, onMetadata)
      room.off(RoomEvent.ParticipantConnected, clearDeadline)
      room.off(RoomEvent.ParticipantDisconnected, waitForRejoin)
      document.removeEventListener('click', resumeAudio, true)
      document.removeEventListener('keydown', resumeAudio, true)
    }
  }, [room, leave, onTokenRefresh])
  return null
}

export default function CallRoom({ session, role, autoStartMedia, onFinish, onRequestEnd, onTokenRefresh, onAgentConnected, Screen }: CallProps & { Screen: ComponentType<CallScreenProps> }) {
  const finished = useRef(false)
  const finish = useCallback((result: CallResult, peerLeft = false) => {
    if (finished.current) return
    finished.current = true
    onFinish(result, peerLeft)
  }, [onFinish])
  const peerLeft = useCallback(() => finish('ended', true), [finish])
  return <LiveKitRoom serverUrl={session.server_url} token={session.participant_token}
    onError={() => finish('failed')} onDisconnected={() => finish('failed')}>
    <Screen onAgentConnected={onAgentConnected} autoStartMedia={autoStartMedia} participantToken={session.participant_token} elapsedMs={session.elapsedMs} room={session.room_name} role={role} leave={onRequestEnd ?? (() => finish('ended'))} />
    {(config.demoClient || config.demoStaff) && <DemoRoomEvents onTokenRefresh={onTokenRefresh} leave={peerLeft} />}
    <RoomAudioRenderer />
  </LiveKitRoom>
}
