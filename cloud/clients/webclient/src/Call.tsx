import Icon from '../../shared/src/Icon.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RoomEvent } from 'livekit-client'
import type { RemoteParticipant } from 'livekit-client'
import { VideoTrack, useRemoteParticipants, useRoomContext } from '@livekit/components-react'
import { useCallFiles } from '../../shared/src/call/use-call-files.ts'
import Attachments from './call/Attachments.tsx'
import { config, localizedUrl } from '../../shared/src/config.ts'
import { t } from '../../shared/src/labels.ts'
import CallRoom from '../../shared/src/call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from '../../shared/src/call/CallRoom.tsx'
import { answeredTopic } from '../../shared/src/rooms.ts'
import { recapTopic, saveRecap } from '../../shared/src/recap.ts'
import { playConnectionChime } from '../../shared/src/call/connection-chime.ts'
import { AdRotation, useWaitingAds } from './call/WaitingAds.tsx'
import { stopReading } from './accessibility.ts'
import { useCall } from '../../shared/src/call/use-call.ts'
import VideoStage from '../../shared/src/call/VideoStage.tsx'
import WaitTimer from './call/WaitTimer.tsx'

function WaitingContent() {
  const ads = useWaitingAds()
  // While the list loads, reserve the ad space instead of flashing the fallback.
  if (!ads || ads.length) return <AdRotation ads={ads ?? []} />
  if (config.waitingLink) return <div className="integration-waiting">
    {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
    <a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a>
  </div>
  return <div className="video-placeholder"><h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
}

function UploadConfirmation() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 1600)
    return () => window.clearTimeout(timer)
  }, [])
  return visible && <div className="upload-confirmation" role="status">
    <div><Icon name="Call complete" />{t.fileAdded}</div>
  </div>
}

function ClientCall({ room, leave, onAgentConnected, participantToken, elapsedMs = 0 }: CallScreenProps) {
  const call = useCall(room, 'client', true)
  const [agent] = useRemoteParticipants()
  const connected = call.ready && call.hasPeers && agent?.attributes.role === 'agent'
  const [started] = useState(() => Date.now() - elapsedMs)
  const transfer = useCallFiles('agent', participantToken)
  const badge = connected ? t.online : call.status === t.reconnecting ? t.reconnecting : t.dialing
  const liveRoom = useRoomContext()
  const announced = useRef(false)
  const chimePlayed = useRef(false)
  const chime = useCallback(() => {
    if (chimePlayed.current) return
    chimePlayed.current = true
    void playConnectionChime()
  }, [])

  useEffect(() => {
    // Only the server sends without a participant.
    const onData = (data: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) => {
      if (topic === answeredTopic && !sender) chime()
      if (config.recap && topic === recapTopic && sender?.attributes.role === 'agent') saveRecap(room, new TextDecoder().decode(data))
    }
    liveRoom.on(RoomEvent.DataReceived, onData)
    return () => { liveRoom.off(RoomEvent.DataReceived, onData) }
  }, [liveRoom, chime, room])

  useEffect(() => {
    if (!connected || announced.current) return
    announced.current = true
    onAgentConnected?.()
    stopReading()
    // Covers a caller who missed the message sent when the agent answered.
    chime()
  }, [connected, onAgentConnected, chime])

  return <div className={`call-screen client-call-screen ${connected ? 'call-live' : 'call-waiting'}`}>
    <div className="call-main">
      <div className="call-media" key={connected ? 'video' : 'promo'}>
        {connected ? <VideoStage call={call} allowFullscreen>
          <div className="video-placeholder">
            <p>{t.agentCameraOff}</p>
          </div>
        </VideoStage> : <WaitingContent />}
      </div>
      <div className="client-call-status">
        <div className="status-copy" key={connected ? 'agent' : 'waiting'}>
          <strong role="status">{connected ? agent?.name || t.agentName : t.waitingAgent}</strong>
          {connected ? <span>{t.service}</span> : <WaitTimer started={started} />}
        </div>
        <span className={connected ? 'call-badge online' : 'call-badge'} role="status">{badge}</span>
      </div>
      <div className="camera-panel">
        <div className="camera-preview" data-camera-enabled={call.isCameraEnabled}>
          {call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
          <button type="button" className="toggle-media"
            aria-label={call.mediaActive ? t.disableCameraAndMic : t.enableCameraAndMic} aria-busy={call.requestingMedia} aria-pressed={call.mediaActive}
            disabled={(!call.ready && !call.mediaActive) || call.requestingMedia} onClick={call.toggleCameraAndMic}>
            {/* Tracks publish independently. Never show a half-enabled control over the preview. */}
            {!call.mediaActive && <>
              <Icon name={call.isCameraEnabled ? 'Camera' : 'Camera off'} />
              <Icon name={call.isMicrophoneEnabled ? 'Microphone' : 'Microphone off'} />
            </>}
          </button>
        </div>
        <div className="call-actions">
          <Attachments transfer={transfer} />
          <button type="button" className="switch-camera" disabled={!call.canFlipCamera} onClick={call.switchCamera}>
            <Icon name="Flip camera" />
            {t.switchCamera}
          </button>
        </div>
        <div className="upload-list" role="status">
          {transfer.message && <span>{transfer.message}</span>}
        </div>
      </div>
      {transfer.uploads.length > 0 && <ul className="upload-tiles">
        {transfer.uploads.map((name, i) => <li key={transfer.uploads.length - i} title={name}>
          {transfer.photos[i] && <img src={transfer.photos[i]} alt="" />}<b>{name}</b>
        </li>)}
      </ul>}
    </div>
    {transfer.uploads.length > 0 && <UploadConfirmation key={transfer.uploads.length} />}
    <p className={call.notice === t.device ? 'media-warning' : 'call-announcement'} role="status">{call.notice}</p>
    <button type="button" className="standalone-leave" onClick={leave}>
      <Icon name="Leave call" />
      {t.leave}
    </button>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={ClientCall} />
}
