import { useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, StartAudio, TrackToggle, VideoTrack, useConnectionState, useLocalParticipant, useRemoteParticipants, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import type { Session } from './App'
import Phone from './Phone'
import { t } from './labels'
import { callUrl } from './callUrl'
import type { CallRole } from './callUrl'

function Controls({ code, role, leave }: { code: string; role: CallRole; leave: () => void }) {
  const state = useConnectionState()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true })
  const { isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const isAgent = role === 'agent'
  const inviteTitle = isAgent ? t.clientCallLink : t.inviteAgent
  const ready = state === ConnectionState.Connected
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

  return <div className="call-screen">
    <div className="call-heading"><p className="eyebrow">{isAgent ? t.agentWorkspace : t.videoHelp}</p><h1>{isAgent ? t.clientCall : peers.length ? t.connected : t.yourCall}</h1>
      <p className="connection-state" role="status"><span className={ready ? 'status-dot ready' : 'status-dot'} />{status}</p>
    </div>
    <div className="video-stage">
      {remoteVideo.length ? remoteVideo.map(track => <VideoTrack className="remote-video" key={track.publication.trackSid} trackRef={track} playsInline />)
        : <div className="video-placeholder"><Phone /><h2>{peers.length ? t.cameraHidden : isAgent ? t.waitingClient : inviteTitle}</h2><p>{peers.length ? t.cameraHiddenNote : isAgent ? t.waitingClientNote : t.inviteAgentNote}</p></div>}
      {localVideo && <VideoTrack className="self-video" trackRef={localVideo} playsInline muted />}
    </div>
    <section className="invite-panel" aria-label={inviteTitle}>
      <div className="invite-panel-heading"><span>{inviteTitle}</span><button type="button" className="small-button" onClick={share}>{t.share}</button></div>
      <div className="invite-link"><input aria-label={t.inviteLink} readOnly value={invite.href} onFocus={(event) => event.target.select()} /><button type="button" onClick={copy}>{t.copy}</button></div>
    </section>
    <div className="controls">
      <TrackToggle source={Track.Source.Microphone} showIcon={true} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isMicrophoneEnabled ? t.micOff : t.micOn}</TrackToggle>
      <TrackToggle source={Track.Source.Camera} showIcon={true} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isCameraEnabled ? t.camOff : t.camOn}</TrackToggle>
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
