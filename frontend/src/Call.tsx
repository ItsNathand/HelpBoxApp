import { useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, StartAudio, TrackToggle, VideoTrack, useConnectionState, useLocalParticipant, useRemoteParticipants, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import type { Session } from './App'
import { t } from './labels'

function Controls({ code, leave }: { code: string; leave: () => void }) {
  const state = useConnectionState()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true })
  const { isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const ready = state === ConnectionState.Connected
  const status = ready ? (peers.length ? t.connected : t.waiting)
    : state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting ? t.reconnecting : t.connecting
  async function copy() {
    try { await navigator.clipboard.writeText(code); setNotice(t.copied) }
    catch { setNotice(t.copyError) }
  }
  return <>
    <p role="status">{status}</p>
    <label>{t.room}<input readOnly value={code} onFocus={(event) => event.target.select()} /></label>
    <button onClick={copy}>{t.copy}</button>
    {tracks.filter(track => !track.participant.isLocal && !track.publication.isMuted).map(track =>
      <VideoTrack key={track.publication.trackSid} trackRef={track} playsInline />)}
    <div className="controls">
      <TrackToggle source={Track.Source.Microphone} showIcon={false} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isMicrophoneEnabled ? t.micOff : t.micOn}</TrackToggle>
      <TrackToggle source={Track.Source.Camera} showIcon={false} disabled={!ready}
        onDeviceError={() => setNotice(t.device)}>{isCameraEnabled ? t.camOff : t.camOn}</TrackToggle>
      <StartAudio label={t.audio} />
      <button className="leave-call" onClick={leave}>{t.leave}</button>
    </div>
    <p role="status">{notice}</p>
    <RoomAudioRenderer />
  </>
}

export default function Call({ session, onFinish }: { session: Session; onFinish: (message: string) => void }) {
  return <LiveKitRoom serverUrl={session.server_url} token={session.participant_token}
    onError={() => onFinish(t.failed)} onDisconnected={() => onFinish(t.failed)}>
    <Controls code={session.room_name} leave={() => onFinish(t.ended)} />
  </LiveKitRoom>
}
