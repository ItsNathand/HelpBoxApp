import { config, localizedUrl } from '../../frontend/config'
import { useEffect, useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, StartAudio, TrackToggle, VideoTrack, useConnectionState, useLocalParticipant, useRemoteParticipants, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import type { Session } from './App'
import Phone from './Phone'
import { t } from './labels'
import { callUrl } from './callUrl'
import type { CallRole } from './callUrl'

function WaitTimer() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const interval = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [])
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  const remainder = String(seconds % 60).padStart(2, '0')
  return <span className="wait-timer" role="timer"><span>{t.waitTime}</span> {config.documentReminder ? `${Math.floor(seconds / 60)} min` : `${minutes}:${remainder}`}</span>
}

function Controls({ code, role, leave }: { code: string; role: CallRole; leave: () => void }) {
  const state = useConnectionState()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true })
  const { isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const isAgent = role === 'agent'
  const inviteTitle = isAgent ? t.clientCallLink : t.inviteAgent
  const ready = state === ConnectionState.Connected
  const waiting = !isAgent && ready && peers.length === 0
  const status = ready ? (peers.length ? t.connected : isAgent ? t.waitingClient : t.waitingAgent)
    : state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting ? t.reconnecting : t.connecting
  const remoteVideo = tracks.filter(track => !track.participant.isLocal && !track.publication.isMuted)
  const localVideo = tracks.find(track => track.participant.isLocal && !track.publication.isMuted)
  const invite = callUrl(code, isAgent ? 'client' : 'agent')

  async function copy() {
    try { await navigator.clipboard.writeText(invite.href); setNotice(t.copied) }
    catch { setNotice(t.copyError) }
  }
  async function share() {
    if (!navigator.share) return copy()
    try { await navigator.share({ title: 'HelpBox', url: invite.href }) }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) await copy() }
  }

  return <div className={`call-screen ${isAgent ? '' : 'client-call-screen'}`}>
    <div className="call-heading">
      {isAgent && <p className="eyebrow">{t.agentWorkspace}</p>}
      <h1>{isAgent ? t.clientCall : t.videoCall}</h1>

      {isAgent && <p className="connection-state" role="status"><span className={ready ? 'status-dot ready' : 'status-dot'} />{status}</p>}
    </div>
    <div className="video-stage">
      {remoteVideo.length ? remoteVideo.map(track => <VideoTrack className="remote-video" key={track.publication.trackSid} trackRef={track} playsInline />)
        : isAgent
          ? <div className="video-placeholder"><Phone /><h2>{peers.length ? t.cameraHidden : t.waitingClient}</h2><p>{peers.length ? t.cameraHiddenNote : t.waitingClientNote}</p></div>
          : waiting ? config.waitingImage ? <img className="waiting-ad" src={config.waitingImage} alt={t.waitingAd} />
          : config.waitingLink ? <div className="integration-waiting">{config.logo && <img src={config.logo.src} alt={config.logo.alt} />}<a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a></div>
          : <div className="video-placeholder"><Phone /><h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
          : <div className="video-placeholder">{ready && <p>{t.agentCameraOff}</p>}</div>}
      {localVideo && <VideoTrack className="self-video" trackRef={localVideo} playsInline muted />}
    </div>
    {!isAgent && <div className="client-call-status">
      {waiting && <span className="waiting-camera-tile"><svg className="waiting-camera is-waiting" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 6h3a3 3 0 0 1 3 3v2l5-3v8l-1.5-.9M16 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a3 3 0 0 1 1-2.3M3 3l18 18" />
      </svg></span>}
      <div role="status"><strong>{status}</strong>{waiting && <p>{t.waitingVideoNote}</p>}</div>
      {waiting && <WaitTimer />}
    </div>}
    {!isAgent && <section className="client-call-actions">
      {waiting && config.documentReminder
        ? <p className="document-ready-note">{t.documentReady}</p>
        : <TrackToggle className="document-camera" source={Track.Source.Camera} showIcon={false} disabled={!ready}
          onDeviceError={() => setNotice(t.device)}>{isCameraEnabled ? t.camOff : t.showDocument}</TrackToggle>}
    </section>}
    {isAgent ? <section className="invite-panel" aria-label={inviteTitle}>
      <div className="invite-panel-heading"><span>{inviteTitle}</span><button type="button" className="small-button" onClick={share}>{t.share}</button></div>
      <div className="invite-link"><input aria-label={t.inviteLink} readOnly value={invite.href} onFocus={(event) => event.target.select()} /><button type="button" onClick={copy}>{t.copy}</button></div>
    </section> : waiting && <>
      <div className="client-invite">
        <button type="button" className="small-button" onClick={share}>{inviteTitle}</button>
        <button type="button" className="small-button" onClick={copy}>{t.copyInvite}</button>
      </div>
      {notice === t.copyError && <input aria-label={t.inviteLink} readOnly value={invite.href} onFocus={(event) => event.target.select()} />}
    </>}
    <div className="controls">
      <TrackToggle source={Track.Source.Microphone} showIcon={true} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isMicrophoneEnabled ? t.micOff : t.micOn}</TrackToggle>
      {isAgent && <TrackToggle source={Track.Source.Camera} showIcon={true} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isCameraEnabled ? t.camOff : t.camOn}</TrackToggle>}
      {!isAgent && ready && <TrackToggle source={Track.Source.Camera} showIcon={true}
        onDeviceError={() => setNotice(t.device)}>{isCameraEnabled ? t.camOff : t.camOn}</TrackToggle>}
      <StartAudio className="start-audio" label={t.audio} />
      <button className="leave-call" onClick={leave}>{t.leave}</button>
    </div>
    <p className="feedback" role="status">{notice}</p>
    <RoomAudioRenderer />
  </div>
}

export default function Call({ session, role, onFinish }: { session: Session; role: CallRole; onFinish: (message: string) => void }) {
  return <LiveKitRoom serverUrl={session.server_url} token={session.participant_token}
    onError={() => onFinish(t.failed)} onDisconnected={() => onFinish(t.failed)}>
    <Controls code={session.room_name} role={role} leave={() => onFinish(t.ended)} />
  </LiveKitRoom>
}
