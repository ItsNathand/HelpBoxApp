import Icon from './Icon.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RoomEvent, Track } from 'livekit-client'
import type { RemoteParticipant } from 'livekit-client'
import { StartAudio, TrackToggle, VideoTrack, useRemoteParticipants, useRoomContext } from '@livekit/components-react'
import { useCallFiles } from './call/use-call-files.ts'
import Attachments from './call/Attachments.tsx'
import { config, localizedUrl } from './config.ts'
import { t } from './labels.ts'
import Phone from './Phone.tsx'
import CallRoom from './call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from './call/CallRoom.tsx'
import { answeredTopic } from './rooms.ts'
import { playConnectionChime } from './call/connection-chime.ts'
import { AdRotation, useWaitingAds } from './call/WaitingAds.tsx'
import { refined } from './refined-copy.ts'
import { stopReading } from './accessibility.ts'
import { useCall } from './call/use-call.ts'
import VideoStage from './call/VideoStage.tsx'
import WaitTimer from './call/WaitTimer.tsx'

const waitDuration = 30_000

function WaitingContent() {
  const ads = useWaitingAds()
  // While the list loads, reserve the ad space instead of flashing the fallback.
  if (ads?.length || (config.demoClient && !ads)) return <AdRotation ads={ads ?? []} />
  if (config.waitingImage) return <figure className="waiting-promo">
    <figcaption>{t.advertisement}</figcaption>
    <img className="waiting-ad" src={config.waitingImage} alt={t.advertisement} />
  </figure>
  if (config.waitingLink) return <div className="integration-waiting">
    {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
    <a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a>
  </div>
  return <div className="video-placeholder">{!config.demoClient && <Phone />}<h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
}

function FileArt() {
  return <svg viewBox="0 0 740 740" aria-hidden="true">
    <path fill="#102b8c" d="M138 126h97v478h276v46a24 24 0 0 1-24 24H138a24 24 0 0 1-24-24V150a24 24 0 0 1 24-24Z" />
    <path fill="#fff" stroke="#102b8c" strokeWidth="11" strokeLinejoin="round" d="M253 71h282l86 86v433a18 18 0 0 1-18 18H253a18 18 0 0 1-18-18V89a18 18 0 0 1 18-18Zm282 0v68a18 18 0 0 0 18 18h68" />
    <path stroke="#102b8c" strokeWidth="11" strokeLinecap="round" d="M298 230h259M298 302h259M298 375h259M298 447h259M298 520h137" />
  </svg>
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

function ClientCall({ room, role, leave, onAgentConnected, participantToken, elapsedMs = 0 }: CallScreenProps) {
  const call = useCall(room, role)
  const [agent] = useRemoteParticipants()
  const connected = call.ready && call.hasPeers && (!config.demoClient || agent?.attributes.role === 'agent')
  const [started] = useState(() => Date.now() - elapsedMs)
  const [timedOut, setTimedOut] = useState(false)
  const demo = config.demoClient
  const transfer = useCallFiles('agent', Boolean(demo), participantToken)
  const waitElapsed = connected || timedOut
  const badge = connected ? t.online : call.status === t.reconnecting ? t.reconnecting : t.dialing
  const liveRoom = useRoomContext()
  const announced = useRef(false)
  const chimePlayed = useRef(false)
  const chime = useCallback(() => {
    if (!config.connectionChime || chimePlayed.current) return
    chimePlayed.current = true
    void playConnectionChime()
  }, [])

  useEffect(() => {
    // Only the server sends without a participant.
    const onData = (_data: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) => {
      if (topic === answeredTopic && !sender) chime()
    }
    liveRoom.on(RoomEvent.DataReceived, onData)
    return () => { liveRoom.off(RoomEvent.DataReceived, onData) }
  }, [liveRoom, chime])

  useEffect(() => {
    if (!connected || announced.current) return
    announced.current = true
    onAgentConnected?.()
    stopReading()
    // Covers a caller who missed the message sent when the agent answered.
    chime()
  }, [connected, onAgentConnected, chime])

  useEffect(() => {
    if (demo || connected || timedOut) return
    const delay = Math.max(0, started + waitDuration - Date.now())
    const timer = window.setTimeout(() => setTimedOut(true), delay)
    return () => window.clearTimeout(timer)
  }, [demo, connected, started, timedOut])

  const cameraIcon = <Icon name={call.isCameraEnabled ? 'Camera' : 'Camera off'} />
  const microphoneIcon = <Icon name={call.isMicrophoneEnabled ? 'Microphone' : 'Microphone off'} />

  return <div className={`call-screen client-call-screen ${connected ? 'call-live' : 'call-waiting'}`}>
    <div className="call-main">
      <div className="call-media" key={connected ? 'video' : 'promo'}>
        {connected ? <VideoStage call={call} showLocal={false} allowFullscreen>
          <div className="video-placeholder">
            <p>{t.agentCameraOff}</p>
          </div>
        </VideoStage> : <WaitingContent />}
      </div>
      <div className="client-call-status">
        <div className="status-copy" key={connected ? 'agent' : 'waiting'}>
          <strong role="status">{connected ? agent?.name || t.agentName : t.waitingAgent}</strong>
          {connected ? <span>{t.service}</span> :
            config.sample ? <span>{refined.wait.replace('{n}', String(config.sample.waitMinutes))}</span> :
            <WaitTimer started={started} duration={waitDuration} live={Boolean(demo || waitElapsed)} />}
        </div>
        {connected || demo ? <span className={connected ? 'call-badge online' : 'call-badge'} role="status">{badge}</span> :
          <details className="client-invite">
            <summary className="call-badge" aria-label={call.inviteTitle} title={call.inviteTitle}>{badge}</summary>
            <div className="invite-actions">
              <button type="button" className="small-button" onClick={call.share}>{call.inviteTitle}</button>
              <button type="button" className="small-button" onClick={call.copy}>{t.copyInvite}</button>
              {call.notice === t.copyError && <input aria-label={t.inviteLink} readOnly value={call.invite.href} onFocus={event => event.target.select()} />}
            </div>
          </details>}
      </div>
      <div className="camera-panel">
        <div className="camera-preview" data-camera-enabled={call.isCameraEnabled}>
          {call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
          {demo ? <button type="button" className="toggle-media"
            aria-label={call.mediaActive ? t.disableCameraAndMic : t.enableCameraAndMic} aria-busy={call.requestingMedia} aria-pressed={call.mediaActive}
            disabled={(!call.ready && !call.mediaActive) || call.requestingMedia} onClick={call.toggleCameraAndMic}>
            {/* Tracks publish independently. Never show a half-enabled control over the preview. */}
            {!call.mediaActive && <>{cameraIcon}{microphoneIcon}</>}
          </button> : <>
            <TrackToggle source={Track.Source.Camera} className="camera-toggle" showIcon={false}
              aria-label={call.isCameraEnabled ? t.camOff : t.camOn} disabled={!call.ready || call.requestingMedia} onDeviceError={call.onDeviceError}>
              {cameraIcon}
            </TrackToggle>
            <TrackToggle source={Track.Source.Microphone} className="mic-toggle" showIcon={false}
              aria-label={call.isMicrophoneEnabled ? t.micOff : t.micOn} disabled={!call.ready || call.requestingMedia} onDeviceError={call.onDeviceError}>
              {microphoneIcon}
            </TrackToggle>
          </>}
        </div>
        <div className="call-actions">
          <Attachments transfer={transfer} live={demo ? connected : waitElapsed} combined={Boolean(demo)} />
          <button type="button" className="switch-camera" disabled={!call.canFlipCamera} onClick={call.switchCamera}>
            <Icon name="Flip camera" />
            {t.switchCamera}
          </button>
        </div>
        {demo && <div className="upload-list" role="status">
          {transfer.message && <span>{transfer.message}</span>}
          {!config.refined && transfer.uploads.map((name, i) => <span key={i} title={name}><b>{name}</b></span>)}
        </div>}
      </div>
      {config.refined && transfer.uploads.length > 0 && <ul className="upload-tiles">
        {transfer.uploads.map((name, i) => <li key={transfer.uploads.length - i} title={name}>
          {transfer.photos[i] ? <img src={transfer.photos[i]} alt={name} /> : <><FileArt /><b>{name}</b></>}
        </li>)}
      </ul>}
    </div>
    {demo && transfer.uploads.length > 0 && <UploadConfirmation key={transfer.uploads.length} />}
    {!demo && <StartAudio className="start-audio small-button" label={t.audio} />}
    <p className={demo && call.notice === t.device ? 'media-warning' : 'call-announcement'} role="status">{call.notice}</p>
    <button type="button" className="standalone-leave" onClick={leave}>
      <Icon name="Leave call" />
      {t.leave}
    </button>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={ClientCall} />
}
