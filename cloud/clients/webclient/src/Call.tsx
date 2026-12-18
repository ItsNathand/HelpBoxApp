import { useEffect, useRef, useState } from 'react'
import { Track } from 'livekit-client'
import { StartAudio, TrackToggle, VideoTrack, useRemoteParticipants } from '@livekit/components-react'
import DeviceActivation from './call/DeviceActivation.tsx'
import type { Device } from './call/DeviceActivation.tsx'
import Attachments from './call/Attachments.tsx'
import { config, localizedUrl } from './config.ts'
import { locale, t } from './labels.ts'
import Phone from './Phone.tsx'
import CallRoom from './call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from './call/CallRoom.tsx'
import { playConnectionChime } from './call/connection-chime.ts'
import { scheduleWaitingAdRotation } from './call/waiting-ads.ts'
import { useCall } from './call/use-call.ts'
import VideoStage from './call/VideoStage.tsx'
import WaitTimer from './call/WaitTimer.tsx'

const waitDuration = 30_000

function WaitingAds({ ads }: { ads: NonNullable<typeof config.waitingAds> }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), 5_000)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!revealed || paused) return
    return scheduleWaitingAdRotation(() => {
      setActiveIndex(index => (index + 1) % ads.length)
    }, ads.length)
  }, [ads.length, paused, revealed])

  return <figure className="waiting-promo waiting-promo-rotating" data-revealed={revealed}>
    <figcaption>{t.advertisement}</figcaption>
    <div className="waiting-ad-frame">
      {ads.map((ad, index) => {
        const active = index === activeIndex
        return <img key={ad.src} className={`waiting-ad waiting-ad-slide${active ? ' is-active' : ''}`}
          src={ad.src} alt={active ? ad.alt[locale] : ''} aria-hidden={!active} />
      })}
      {ads.length > 1 && <button className="waiting-ad-toggle" type="button" onClick={() => setPaused(!paused)}
        aria-label={paused ? t.resumeAds : t.pauseAds}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zm6 0h4v14h-4z" />}
        </svg>
      </button>}
    </div>
  </figure>
}

function WaitingContent() {
  if (config.waitingAds?.length) return <WaitingAds ads={config.waitingAds} />
  if (config.waitingImage) return <figure className="waiting-promo">
    <figcaption>{t.advertisement}</figcaption>
    <img className="waiting-ad" src={config.waitingImage} alt={t.advertisement} />
  </figure>
  if (config.waitingLink) return <div className="integration-waiting">
    {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
    <a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a>
  </div>
  return <div className="video-placeholder"><Phone /><h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
}

function ClientCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  const [agent] = useRemoteParticipants()
  const connected = call.ready && call.hasPeers && (!config.demoClient || agent?.attributes.role === 'agent')
  const [started] = useState(Date.now)
  const [timedOut, setTimedOut] = useState(false)
  const demo = config.demoClient
  const [device, setDevice] = useState<Device | null>(null)
  const waitElapsed = connected || timedOut
  const badge = connected ? t.online : call.status === t.reconnecting ? t.reconnecting : t.dialing
  const chimePlayed = useRef(false)

  useEffect(() => {
    if (!config.connectionChime || chimePlayed.current || !connected) return
    chimePlayed.current = true
    playConnectionChime(connected)
  }, [connected])

  useEffect(() => {
    if (connected || timedOut) return
    const delay = Math.max(0, started + waitDuration - Date.now())
    const timer = window.setTimeout(() => setTimedOut(true), delay)
    return () => window.clearTimeout(timer)
  }, [connected, started, timedOut])

  return <div className={`call-screen client-call-screen ${connected ? 'call-live' : 'call-waiting'}`}>
    <div className="call-media" key={connected ? 'video' : 'promo'}>
      {connected ? <VideoStage call={call} showLocal={false} allowFullscreen>
        <div className="video-placeholder">
          {!connected && <span className="waiting-dots" aria-hidden="true"><i /><i /><i /></span>}
          <p>{connected ? t.agentCameraOff : t.waitingVideoNote}</p>
        </div>
      </VideoStage> : <WaitingContent />}
    </div>
    <div className="client-call-status">
      <div className="status-copy" key={connected ? 'agent' : 'waiting'}>
        <strong role="status">{connected ? agent?.name || t.agentName : t.waitingAgent}</strong>
        {connected ? <span>{t.service}</span> :
          <WaitTimer started={started} duration={waitDuration} live={Boolean(demo || waitElapsed)} />}
      </div>
      {connected ? <span className="call-badge online" role="status">{badge}</span> :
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
      <div className="camera-preview" data-show-mic={connected || call.isMicrophoneEnabled || call.isCameraEnabled}>
        {call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
        <TrackToggle onClickCapture={event => {
          if (demo && !call.isCameraEnabled) {
            event.stopPropagation()
            setDevice('camera')
          }
        }} source={Track.Source.Camera} className="camera-toggle" showIcon={false}
          aria-label={call.isCameraEnabled ? t.camOff : t.camOn} disabled={!call.ready || call.requestingMedia} onDeviceError={call.onDeviceError}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h12v12H3Z M15 10l6-3v10l-6-3Z" /></svg>
        </TrackToggle>
        <TrackToggle onClickCapture={event => {
          if (demo && !call.isMicrophoneEnabled) {
            event.stopPropagation()
            setDevice('microphone')
          }
        }} source={Track.Source.Microphone} className="mic-toggle" showIcon={false}
          aria-label={call.isMicrophoneEnabled ? t.micOff : t.micOn} disabled={!call.ready || call.requestingMedia} onDeviceError={call.onDeviceError}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <g className="mic-on-icon">
              <rect x="9" y="3" width="6" height="12" rx="3" />
              <path d="M6 11v1a6 6 0 0 0 12 0v-1M12 18v3m-3 0h6" />
            </g>
            <path className="mic-off-icon" d="M3 3l18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 10V6a3 3 0 0 0-5.8-1M6 11v1a6 6 0 0 0 10.4 4.1M18 11v1m-6 6v3m-3 0h6" />
          </svg>
        </TrackToggle>
      </div>
      <div className="call-actions">
        <Attachments live={demo ? connected : waitElapsed} combined={Boolean(demo)} />
        <button type="button" className="switch-camera" disabled={!call.canFlipCamera} onClick={call.switchCamera}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 0 1 16-5l2 3 M21 4v5h-5 M21 13a9 9 0 0 1-16 5l-2-3 M3 20v-5h5" /></svg>
          {t.switchCamera}
        </button>
      </div>
    </div>
    {device && <DeviceActivation device={device} onClose={() => setDevice(null)} />}
    <StartAudio className="start-audio small-button" label={t.audio} />
    <p className="call-announcement" role="status">{call.notice}</p>
    <button type="button" className="standalone-leave" onClick={leave}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 14l1-3q9-6 18 0l1 3-5 2-2-3q-3-1-6 0l-2 3Z" /></svg>
      {t.leave}
    </button>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={ClientCall} />
}
